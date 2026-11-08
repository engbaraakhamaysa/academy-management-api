import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  enrollmentSegments,
  enrollmentEvents,
  enrollments,
  creditTransfers,
  refunds,
} from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
import type {
  Reader,
  Transaction,
} from "../enrollments/enrollments.repository.js";
export async function history(
  academyId: string,
  enrollmentId: string,
  tx: Reader = db,
) {
  const segments = await tx
    .select()
    .from(enrollmentSegments)
    .where(
      and(
        eq(enrollmentSegments.academyId, academyId),
        eq(enrollmentSegments.enrollmentId, enrollmentId),
      ),
    )
    .orderBy(enrollmentSegments.createdAt, enrollmentSegments.id);
  const events = await tx
    .select()
    .from(enrollmentEvents)
    .where(
      and(
        eq(enrollmentEvents.academyId, academyId),
        eq(enrollmentEvents.enrollmentId, enrollmentId),
      ),
    )
    .orderBy(enrollmentEvents.createdAt, enrollmentEvents.id);
  return {
    segments,
    events: events.map(({ requestHash: _hash, ...event }) => event),
  };
}
export async function findEvent(
  tx: Transaction,
  academyId: string,
  requestId: string,
) {
  const [row] = await tx
    .select()
    .from(enrollmentEvents)
    .where(
      and(
        eq(enrollmentEvents.academyId, academyId),
        eq(enrollmentEvents.requestId, requestId),
      ),
    );
  return row;
}
export async function saveEvent(
  tx: Transaction,
  input: typeof enrollmentEvents.$inferInsert,
) {
  const [row] = await tx.insert(enrollmentEvents).values(input).returning();
  const { requestHash: _hash, ...event } = row!;
  return event;
}
export async function changeEnrollment(
  tx: Transaction,
  academyId: string,
  id: string,
  change: Partial<typeof enrollments.$inferInsert>,
) {
  const [row] = await tx
    .update(enrollments)
    .set(change)
    .where(and(eq(enrollments.academyId, academyId), eq(enrollments.id, id)))
    .returning();
  return row!;
}
export async function closeSegment(
  tx: Transaction,
  academyId: string,
  segment: typeof enrollmentSegments.$inferSelect,
  effectiveOn: string,
) {
  await tx
    .update(enrollmentSegments)
    .set({
      exitedOn: effectiveOn,
      enteredOn:
        effectiveOn < segment.enteredOn ? effectiveOn : segment.enteredOn,
    })
    .where(
      and(
        eq(enrollmentSegments.academyId, academyId),
        eq(enrollmentSegments.id, segment.id),
      ),
    );
}
export async function addSegment(
  tx: Transaction,
  input: typeof enrollmentSegments.$inferInsert,
) {
  await tx.insert(enrollmentSegments).values(input);
}
export async function findCredit(
  academyId: string,
  id: string,
  tx: Reader = db,
) {
  const [row] = await tx
    .select()
    .from(creditTransfers)
    .where(
      and(eq(creditTransfers.academyId, academyId), eq(creditTransfers.id, id)),
    );
  if (!row) throw new HttpError(404, "Credit transfer not found");
  return row;
}
export async function findRefund(
  academyId: string,
  id: string,
  tx: Reader = db,
) {
  const [row] = await tx
    .select()
    .from(refunds)
    .where(and(eq(refunds.academyId, academyId), eq(refunds.id, id)));
  if (!row) throw new HttpError(404, "Refund not found");
  return row;
}
export async function existingMovement(
  tx: Transaction,
  academyId: string,
  requestId: string,
  kind: "credit" | "refund",
) {
  if (kind === "credit") {
    const [row] = await tx
      .select()
      .from(creditTransfers)
      .where(
        and(
          eq(creditTransfers.academyId, academyId),
          eq(creditTransfers.requestId, requestId),
        ),
      );
    return row;
  }
  const [row] = await tx
    .select()
    .from(refunds)
    .where(
      and(eq(refunds.academyId, academyId), eq(refunds.requestId, requestId)),
    );
  return row;
}
export async function insertCredit(
  tx: Transaction,
  input: typeof creditTransfers.$inferInsert,
) {
  const [row] = await tx.insert(creditTransfers).values(input).returning();
  return row!;
}
export async function insertRefund(
  tx: Transaction,
  input: typeof refunds.$inferInsert,
) {
  const [row] = await tx.insert(refunds).values(input).returning();
  return row!;
}
export async function reverseCredit(
  tx: Transaction,
  academyId: string,
  id: string,
  userId: string,
  reason: string,
) {
  const [row] = await tx
    .update(creditTransfers)
    .set({
      status: "reversed",
      reversedAt: new Date(),
      reversedBy: userId,
      reverseReason: reason,
    })
    .where(
      and(eq(creditTransfers.academyId, academyId), eq(creditTransfers.id, id)),
    )
    .returning();
  return row!;
}
export async function reverseRefund(
  tx: Transaction,
  academyId: string,
  id: string,
  userId: string,
  reason: string,
  returnedOn: string,
) {
  const [row] = await tx
    .update(refunds)
    .set({
      status: "reversed",
      reversedAt: new Date(),
      reversedBy: userId,
      reverseReason: reason,
      returnedOn,
    })
    .where(and(eq(refunds.academyId, academyId), eq(refunds.id, id)))
    .returning();
  return row!;
}
export async function dependentMovements(
  tx: Transaction,
  academyId: string,
  enrollmentIds: string[],
) {
  if (!enrollmentIds.length) return false;
  const credit = await tx
    .select({ id: creditTransfers.id })
    .from(creditTransfers)
    .where(
      and(
        eq(creditTransfers.academyId, academyId),
        eq(creditTransfers.status, "active"),
        inArray(creditTransfers.fromEnrollmentId, enrollmentIds),
      ),
    )
    .limit(1);
  const refund = await tx
    .select({ id: refunds.id })
    .from(refunds)
    .where(
      and(
        eq(refunds.academyId, academyId),
        eq(refunds.status, "paid"),
        inArray(refunds.enrollmentId, enrollmentIds),
      ),
    )
    .limit(1);
  return credit.length > 0 || refund.length > 0;
}
export async function studentMovements(
  academyId: string,
  studentId: string,
  tx: Reader = db,
) {
  return {
    creditTransfers: await tx
      .select()
      .from(creditTransfers)
      .where(
        and(
          eq(creditTransfers.academyId, academyId),
          eq(creditTransfers.studentId, studentId),
        ),
      ),
    refunds: await tx
      .select()
      .from(refunds)
      .where(
        and(eq(refunds.academyId, academyId), eq(refunds.studentId, studentId)),
      ),
  };
}
