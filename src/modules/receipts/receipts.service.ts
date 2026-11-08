import { dependentMovements } from "../settlements/settlements.repository.js";
import { createHash } from "node:crypto";
import { db } from "../../db/client.js";
import { HttpError } from "../../shared/http.js";
import { cents, decimal } from "../../shared/money.js";
import {
  lockStudent,
  balances,
} from "../enrollments/enrollments.repository.js";
import * as repository from "./receipts.repository.js";
import type { PaymentInput } from "./receipts.validator.js";
export function suggest(
  rows: Awaited<ReturnType<typeof balances>>,
  amount: string,
) {
  let remaining = cents(amount);
  const allocations: { enrollmentId: string; amount: string }[] = [];
  for (const row of rows) {
    const available = cents(row.outstanding);
    const value = remaining < available ? remaining : available;
    if (value > 0n) {
      allocations.push({ enrollmentId: row.id, amount: decimal(value) });
      remaining -= value;
    }
  }
  if (remaining > 0n)
    throw new HttpError(409, "Payment exceeds outstanding balance");
  return allocations;
}
export async function suggestion(
  academyId: string,
  studentId: string,
  amount: string,
) {
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, studentId);
    return suggest(await balances(academyId, studentId, tx), amount);
  });
}
export async function confirm(
  academyId: string,
  userId: string,
  input: PaymentInput,
) {
  const requestHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, input.studentId);
    const existing = await repository.findRequest(
      tx,
      academyId,
      input.requestId,
    );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return repository.get(academyId, existing.id, tx);
    }
    const rows = await balances(academyId, input.studentId, tx);
    const suggested = suggest(rows, input.amount);
    const allocations = input.allocations ?? suggested;
    if (
      new Set(allocations.map((a) => a.enrollmentId)).size !==
      allocations.length
    )
      throw new HttpError(400, "Duplicate allocation");
    if (
      allocations.reduce((sum, a) => sum + cents(a.amount), 0n) !==
      cents(input.amount)
    )
      throw new HttpError(400, "Allocations must equal payment amount");
    for (const a of allocations) {
      const row = rows.find((r) => r.id === a.enrollmentId);
      if (!row) throw new HttpError(404, "Enrollment not found for student");
      if (cents(a.amount) > cents(row.outstanding))
        throw new HttpError(409, "Allocation exceeds enrollment balance");
    }
    return repository.insert(
      tx,
      { ...input, academyId, createdBy: userId, requestHash },
      allocations,
    );
  });
}
export async function voidReceipt(
  academyId: string,
  userId: string,
  id: string,
  reason: string,
) {
  const receipt = await repository.get(academyId, id);
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, receipt.studentId);
    const current = await repository.get(academyId, id, tx);
    if (current.status !== "confirmed")
      throw new HttpError(409, "Receipt already void");
    if (
      await dependentMovements(
        tx,
        academyId,
        current.allocations.map((a) => a.enrollmentId),
      )
    )
      throw new HttpError(
        409,
        "Settle dependent credit transfers and refunds first",
      );
    return repository.markVoid(tx, academyId, id, userId, reason);
  });
}
