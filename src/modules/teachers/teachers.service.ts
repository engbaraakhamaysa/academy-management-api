import { createHash } from "node:crypto";
import { db } from "../../db/client.js";
import { cents, decimal } from "../../shared/money.js";
import { HttpError } from "../../shared/http.js";
import { getCohort } from "../enrollments/enrollments.repository.js";
import { safeMovement } from "../../shared/ledger.js";
import * as repository from "./teacher-ledger.repository.js";
import type {
  AssignmentInput,
  TimeInput,
  PaymentInput,
} from "./teachers.validator.js";
const hash = (input: unknown) =>
  createHash("sha256").update(JSON.stringify(input)).digest("hex");
export async function assign(academyId: string, input: AssignmentInput) {
  return db.transaction(async (tx) => {
    const teacher = await repository.lockTeacher(
      tx,
      academyId,
      input.teacherId,
    );
    if (!teacher.active) throw new HttpError(409, "Teacher is archived");
    await getCohort(tx, academyId, input.cohortId);
    return repository.addAssignment(tx, { ...input, academyId });
  });
}
export async function logTime(
  academyId: string,
  userId: string,
  input: TimeInput,
) {
  const requestHash = hash(input);
  return db.transaction(async (tx) => {
    const teacher = await repository.lockTeacher(
      tx,
      academyId,
      input.teacherId,
    );
    const existing = await repository.existingTime(
      tx,
      academyId,
      input.requestId,
    );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return safeMovement(existing);
    }
    if (!teacher.active) throw new HttpError(409, "Teacher is archived");
    const { assignment, cohort } = await repository.getAssignment(
      tx,
      academyId,
      input.assignmentId,
      input.teacherId,
    );
    if (
      !assignment.active ||
      input.taughtOn < cohort.startsOn ||
      input.taughtOn >= cohort.endsOn
    )
      throw new HttpError(409, "Time must be within cohort dates");
    const current = await repository.ledger(academyId, input.teacherId, tx);
    if (
      current.time
        .filter((t) => t.status === "posted" && t.taughtOn === input.taughtOn)
        .reduce((sum, t) => sum + t.minutes, 0) +
        input.minutes >
      1440
    )
      throw new HttpError(409, "Daily teaching time exceeds 24 hours");
    const earned = decimal(
      (cents(assignment.hourlyRate) * BigInt(input.minutes) * 2n + 60n) / 120n,
    );
    return safeMovement(
      await repository.addTime(tx, {
        ...input,
        academyId,
        createdBy: userId,
        requestHash,
        hourlyRate: assignment.hourlyRate,
        earned,
      }),
    );
  });
}
export async function pay(
  academyId: string,
  userId: string,
  input: PaymentInput,
) {
  const requestHash = hash(input);
  return db.transaction(async (tx) => {
    await repository.lockTeacher(tx, academyId, input.teacherId);
    const existing = await repository.existingPayment(
      tx,
      academyId,
      input.requestId,
    );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return safeMovement(existing);
    }
    const current = await repository.ledger(academyId, input.teacherId, tx);
    if (cents(input.amount) > cents(current.outstanding))
      throw new HttpError(409, "Payment exceeds teacher outstanding balance");
    return safeMovement(
      await repository.addPayment(tx, {
        ...input,
        academyId,
        createdBy: userId,
        requestHash,
      }),
    );
  });
}
export async function voidEntry(
  academyId: string,
  userId: string,
  id: string,
  reason: string,
  kind: "time" | "payment",
) {
  const initial =
    kind === "time"
      ? await repository.getTime(academyId, id)
      : await repository.getPayment(academyId, id);
  return db.transaction(async (tx) => {
    await repository.lockTeacher(tx, academyId, initial.teacherId);
    if (kind === "time") {
      const current = await repository.getTime(academyId, id, tx);
      if (current.status !== "posted")
        throw new HttpError(409, "Time entry already void");
      const ledger = await repository.ledger(academyId, current.teacherId, tx);
      if (cents(ledger.outstanding) < cents(current.earned))
        throw new HttpError(409, "Reverse dependent teacher payments first");
      return safeMovement(
        await repository.voidTime(tx, academyId, id, userId, reason),
      );
    }
    const current = await repository.getPayment(academyId, id, tx);
    if (current.status !== "paid")
      throw new HttpError(409, "Payment already void");
    return safeMovement(
      await repository.voidPayment(tx, academyId, id, userId, reason),
    );
  });
}
export async function statement(academyId: string, teacherId: string) {
  return db.transaction(async (tx) => {
    const teacher = await repository.lockTeacher(tx, academyId, teacherId);
    return {
      teacher,
      currency: "ILS",
      ...(await repository.ledger(academyId, teacherId, tx)),
    };
  });
}
