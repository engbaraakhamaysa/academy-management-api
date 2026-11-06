import { createHash } from "node:crypto";
import { db } from "../../db/client.js";
import { HttpError } from "../../shared/http.js";
import { cents, decimal, positive } from "../../shared/money.js";
import {
  get,
  lockStudent,
  getCohort,
  insertEnrollment,
  balances,
} from "../enrollments/enrollments.repository.js";
import * as repository from "./settlements.repository.js";
import { proratedFee } from "./proration.js";
import type {
  ChangeInput,
  CreditInput,
  RefundInput,
} from "./settlements.validator.js";
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const safeMovement = <T extends { requestHash: string }>(row: T) => {
  const { requestHash: _hash, ...safe } = row;
  return safe;
};
export async function change(
  academyId: string,
  userId: string,
  enrollmentId: string,
  kind: "transfer" | "withdraw" | "switch",
  input: ChangeInput,
) {
  const initial = await get(academyId, enrollmentId);
  const requestHash = hash({ enrollmentId, kind, input });
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, initial.studentId);
    const enrollment = await get(academyId, enrollmentId, tx);
    const existing = await repository.findEvent(tx, academyId, input.requestId);
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return { event: safeMovement(existing), enrollment };
    }
    if (enrollment.status !== "active")
      throw new HttpError(409, "Enrollment is already settled");
    const history = await repository.history(academyId, enrollmentId, tx);
    const current = history.segments.find((s) => s.exitedOn === null);
    if (!current) throw new Error("Missing active enrollment segment");
    if (history.segments.length > 1 && input.effectiveOn < current.enteredOn)
      throw new HttpError(409, "Date precedes latest transfer");
    let feeAfter: string;
    let newEnrollmentId: string | undefined;
    let updated: typeof enrollment;
    if (kind === "transfer") {
      const cohort = await getCohort(tx, academyId, input.cohortId!);
      if (
        cohort.courseId !== enrollment.courseId ||
        cohort.id === enrollment.cohortId
      )
        throw new HttpError(
          409,
          "Select a different cohort in the same course",
        );
      feeAfter = decimal(
        positive(
          cents(enrollment.fee) + cents(cohort.price) - cents(current.price),
        ),
      );
      await repository.closeSegment(tx, academyId, current, input.effectiveOn);
      await repository.addSegment(tx, {
        academyId,
        enrollmentId,
        cohortId: cohort.id,
        price: cohort.price,
        startsOn: cohort.startsOn,
        endsOn: cohort.endsOn,
        enteredOn: input.effectiveOn,
      });
      updated = await repository.changeEnrollment(tx, academyId, enrollmentId, {
        cohortId: cohort.id,
        fee: feeAfter,
      });
    } else {
      feeAfter = proratedFee(
        history.segments,
        input.effectiveOn,
        enrollment.fee,
      );
      await repository.closeSegment(tx, academyId, current, input.effectiveOn);
      updated = await repository.changeEnrollment(tx, academyId, enrollmentId, {
        fee: feeAfter,
        status: kind === "withdraw" ? "withdrawn" : "switched",
      });
      if (kind === "switch") {
        const cohort = await getCohort(tx, academyId, input.cohortId!);
        if (cohort.courseId === enrollment.courseId)
          throw new HttpError(
            409,
            "Use cohort transfer within the same course",
          );
        newEnrollmentId = (
          await insertEnrollment(tx, academyId, enrollment.studentId, cohort)
        ).id;
      }
    }
    const event = await repository.saveEvent(tx, {
      academyId,
      enrollmentId,
      newEnrollmentId: newEnrollmentId ?? null,
      kind,
      effectiveOn: input.effectiveOn,
      feeBefore: enrollment.fee,
      feeAfter,
      reason: input.reason,
      createdBy: userId,
      requestId: input.requestId,
      requestHash,
    });
    return { event, enrollment: updated };
  });
}
export async function applyCredit(
  academyId: string,
  userId: string,
  input: CreditInput,
) {
  const requestHash = hash(input);
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, input.studentId);
    const existing = await repository.existingMovement(
      tx,
      academyId,
      input.requestId,
      "credit",
    );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return safeMovement(existing);
    }
    const rows = await balances(academyId, input.studentId, tx);
    const from = rows.find((r) => r.id === input.fromEnrollmentId);
    const to = rows.find((r) => r.id === input.toEnrollmentId);
    if (!from || !to)
      throw new HttpError(404, "Enrollment not found for student");
    if (
      from.id === to.id ||
      cents(input.amount) > cents(from.credit) ||
      cents(input.amount) > cents(to.outstanding)
    )
      throw new HttpError(409, "Credit unavailable or exceeds target balance");
    return safeMovement(
      await repository.insertCredit(tx, {
        ...input,
        academyId,
        createdBy: userId,
        requestHash,
      }),
    );
  });
}
export async function refund(
  academyId: string,
  userId: string,
  input: RefundInput,
) {
  const requestHash = hash(input);
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, input.studentId);
    const existing = await repository.existingMovement(
      tx,
      academyId,
      input.requestId,
      "refund",
    );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return safeMovement(existing);
    }
    const row = (await balances(academyId, input.studentId, tx)).find(
      (r) => r.id === input.enrollmentId,
    );
    if (!row) throw new HttpError(404, "Enrollment not found for student");
    if (cents(input.amount) > cents(row.credit))
      throw new HttpError(409, "Refund exceeds available credit");
    return safeMovement(
      await repository.insertRefund(tx, {
        ...input,
        academyId,
        createdBy: userId,
        requestHash,
      }),
    );
  });
}
export async function reverseCredit(
  academyId: string,
  userId: string,
  id: string,
  reason: string,
) {
  const initial = await repository.findCredit(academyId, id);
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, initial.studentId);
    const current = await repository.findCredit(academyId, id, tx);
    if (current.status !== "active")
      throw new HttpError(409, "Credit transfer already reversed");
    const target = (await balances(academyId, current.studentId, tx)).find(
      (r) => r.id === current.toEnrollmentId,
    );
    if (!target || cents(target.applied) < cents(current.amount))
      throw new HttpError(409, "Settle dependent movements on target first");
    return safeMovement(
      await repository.reverseCredit(tx, academyId, id, userId, reason),
    );
  });
}
export async function reverseRefund(
  academyId: string,
  userId: string,
  id: string,
  reason: string,
  returnedOn: string,
) {
  const initial = await repository.findRefund(academyId, id);
  return db.transaction(async (tx) => {
    await lockStudent(tx, academyId, initial.studentId);
    const current = await repository.findRefund(academyId, id, tx);
    if (current.status !== "paid" || returnedOn < current.paidOn)
      throw new HttpError(409, "Invalid refund reversal");
    return safeMovement(
      await repository.reverseRefund(
        tx,
        academyId,
        id,
        userId,
        reason,
        returnedOn,
      ),
    );
  });
}
