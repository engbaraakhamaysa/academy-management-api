import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  teachers,
  cohortTeachers,
  cohorts,
  teachingTime,
  teacherPayments,
} from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
import { cents, decimal } from "../../shared/money.js";
import type {
  Reader,
  Transaction,
} from "../enrollments/enrollments.repository.js";
export async function lockTeacher(
  tx: Transaction,
  academyId: string,
  id: string,
) {
  const [teacher] = await tx
    .select()
    .from(teachers)
    .where(and(eq(teachers.academyId, academyId), eq(teachers.id, id)))
    .for("update");
  if (!teacher) throw new HttpError(404, "Teacher not found");
  return teacher;
}
export async function getAssignment(
  tx: Reader,
  academyId: string,
  id: string,
  teacherId: string,
) {
  const [row] = await tx
    .select({ assignment: cohortTeachers, cohort: cohorts })
    .from(cohortTeachers)
    .innerJoin(
      cohorts,
      and(
        eq(cohorts.academyId, academyId),
        eq(cohorts.id, cohortTeachers.cohortId),
      ),
    )
    .where(
      and(
        eq(cohortTeachers.academyId, academyId),
        eq(cohortTeachers.id, id),
        eq(cohortTeachers.teacherId, teacherId),
      ),
    );
  if (!row) throw new HttpError(404, "Assignment not found");
  return row;
}
export async function addAssignment(
  tx: Transaction,
  input: typeof cohortTeachers.$inferInsert,
) {
  const [row] = await tx.insert(cohortTeachers).values(input).returning();
  return row!;
}
export async function assignments(
  academyId: string,
  limit: number,
  offset: number,
  cohortId?: string,
  teacherId?: string,
) {
  return db
    .select()
    .from(cohortTeachers)
    .where(
      and(
        eq(cohortTeachers.academyId, academyId),
        cohortId ? eq(cohortTeachers.cohortId, cohortId) : undefined,
        teacherId ? eq(cohortTeachers.teacherId, teacherId) : undefined,
      ),
    )
    .orderBy(cohortTeachers.createdAt, cohortTeachers.id)
    .limit(limit)
    .offset(offset);
}
export async function ledger(
  academyId: string,
  teacherId: string,
  tx: Reader = db,
) {
  const time = await tx
    .select()
    .from(teachingTime)
    .where(
      and(
        eq(teachingTime.academyId, academyId),
        eq(teachingTime.teacherId, teacherId),
      ),
    )
    .orderBy(teachingTime.createdAt, teachingTime.id);
  const payments = await tx
    .select()
    .from(teacherPayments)
    .where(
      and(
        eq(teacherPayments.academyId, academyId),
        eq(teacherPayments.teacherId, teacherId),
      ),
    )
    .orderBy(teacherPayments.createdAt, teacherPayments.id);
  const earned = time
    .filter((t) => t.status === "posted")
    .reduce((sum, t) => sum + cents(t.earned), 0n);
  const paid = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + cents(p.amount), 0n);
  return {
    time: time.map(({ requestHash: _hash, ...row }) => row),
    payments: payments.map(({ requestHash: _hash, ...row }) => row),
    earned: decimal(earned),
    paid: decimal(paid),
    outstanding: decimal(earned - paid),
  };
}
export async function existingTime(
  tx: Transaction,
  academyId: string,
  requestId: string,
) {
  const [row] = await tx
    .select()
    .from(teachingTime)
    .where(
      and(
        eq(teachingTime.academyId, academyId),
        eq(teachingTime.requestId, requestId),
      ),
    );
  return row;
}
export async function existingPayment(
  tx: Transaction,
  academyId: string,
  requestId: string,
) {
  const [row] = await tx
    .select()
    .from(teacherPayments)
    .where(
      and(
        eq(teacherPayments.academyId, academyId),
        eq(teacherPayments.requestId, requestId),
      ),
    );
  return row;
}
export async function addTime(
  tx: Transaction,
  input: typeof teachingTime.$inferInsert,
) {
  const [row] = await tx.insert(teachingTime).values(input).returning();
  return row!;
}
export async function addPayment(
  tx: Transaction,
  input: typeof teacherPayments.$inferInsert,
) {
  const [row] = await tx.insert(teacherPayments).values(input).returning();
  return row!;
}
export async function getTime(academyId: string, id: string, tx: Reader = db) {
  const [row] = await tx
    .select()
    .from(teachingTime)
    .where(and(eq(teachingTime.academyId, academyId), eq(teachingTime.id, id)));
  if (!row) throw new HttpError(404, "Teaching time not found");
  return row;
}
export async function getPayment(
  academyId: string,
  id: string,
  tx: Reader = db,
) {
  const [row] = await tx
    .select()
    .from(teacherPayments)
    .where(
      and(eq(teacherPayments.academyId, academyId), eq(teacherPayments.id, id)),
    );
  if (!row) throw new HttpError(404, "Teacher payment not found");
  return row;
}
export async function voidTime(
  tx: Transaction,
  academyId: string,
  id: string,
  userId: string,
  reason: string,
) {
  const [row] = await tx
    .update(teachingTime)
    .set({
      status: "void",
      voidedBy: userId,
      voidedAt: new Date(),
      voidReason: reason,
    })
    .where(and(eq(teachingTime.academyId, academyId), eq(teachingTime.id, id)))
    .returning();
  return row!;
}
export async function voidPayment(
  tx: Transaction,
  academyId: string,
  id: string,
  userId: string,
  reason: string,
) {
  const [row] = await tx
    .update(teacherPayments)
    .set({
      status: "void",
      voidedBy: userId,
      voidedAt: new Date(),
      voidReason: reason,
    })
    .where(
      and(eq(teacherPayments.academyId, academyId), eq(teacherPayments.id, id)),
    )
    .returning();
  return row!;
}
