import { studentMovements } from "../settlements/settlements.repository.js";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  enrollments,
  enrollmentSegments,
  students,
  cohorts,
  courses,
  receiptAllocations,
  receipts,
} from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
import { cents, decimal, positive } from "../../shared/money.js";
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Reader = typeof db | Transaction;
export async function lockStudent(
  tx: Transaction,
  academyId: string,
  studentId: string,
) {
  const [student] = await tx
    .select()
    .from(students)
    .where(and(eq(students.academyId, academyId), eq(students.id, studentId)))
    .for("update");
  if (!student) throw new HttpError(404, "Student not found");
  return student;
}
export async function getCohort(tx: Reader, academyId: string, id: string) {
  const [row] = await tx
    .select({ cohort: cohorts, course: courses })
    .from(cohorts)
    .innerJoin(
      courses,
      and(eq(courses.id, cohorts.courseId), eq(courses.academyId, academyId)),
    )
    .where(and(eq(cohorts.academyId, academyId), eq(cohorts.id, id)))
    .for("share");
  if (!row || !row.cohort.active || !row.course.active)
    throw new HttpError(404, "Active cohort not found");
  return row.cohort;
}
export async function get(academyId: string, id: string, tx: Reader = db) {
  const [row] = await tx
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.academyId, academyId), eq(enrollments.id, id)));
  if (!row) throw new HttpError(404, "Enrollment not found");
  return row;
}
async function readBalances(
  academyId: string,
  studentId: string,
  tx: Reader = db,
) {
  const rows = await tx
    .select()
    .from(enrollments)
    .where(
      and(
        eq(enrollments.academyId, academyId),
        eq(enrollments.studentId, studentId),
      ),
    )
    .orderBy(enrollments.createdAt, enrollments.id);
  const allocations = await tx
    .select({
      enrollmentId: receiptAllocations.enrollmentId,
      amount: receiptAllocations.amount,
    })
    .from(receiptAllocations)
    .innerJoin(
      receipts,
      and(
        eq(receipts.id, receiptAllocations.receiptId),
        eq(receipts.academyId, academyId),
      ),
    )
    .where(
      and(
        eq(receiptAllocations.academyId, academyId),
        eq(receiptAllocations.studentId, studentId),
        eq(receipts.status, "confirmed"),
      ),
    );
  const paid = new Map<string, bigint>();
  for (const a of allocations)
    paid.set(
      a.enrollmentId,
      (paid.get(a.enrollmentId) ?? 0n) + cents(a.amount),
    );
  const movements = await studentMovements(academyId, studentId, tx);
  for (const c of movements.creditTransfers)
    if (c.status === "active") {
      paid.set(
        c.fromEnrollmentId,
        (paid.get(c.fromEnrollmentId) ?? 0n) - cents(c.amount),
      );
      paid.set(
        c.toEnrollmentId,
        (paid.get(c.toEnrollmentId) ?? 0n) + cents(c.amount),
      );
    }
  for (const r of movements.refunds)
    if (r.status === "paid")
      paid.set(
        r.enrollmentId,
        (paid.get(r.enrollmentId) ?? 0n) - cents(r.amount),
      );
  return rows.map((row) => {
    const applied = paid.get(row.id) ?? 0n;
    const balance = cents(row.fee) - applied;
    return {
      ...row,
      applied: decimal(applied),
      outstanding: decimal(positive(balance)),
      credit: decimal(positive(-balance)),
    };
  });
}
export async function insertEnrollment(
  tx: Transaction,
  academyId: string,
  studentId: string,
  cohort: Awaited<ReturnType<typeof getCohort>>,
) {
  const [enrollment] = await tx
    .insert(enrollments)
    .values({
      academyId,
      studentId,
      courseId: cohort.courseId,
      cohortId: cohort.id,
      fee: cohort.price,
    })
    .returning();
  if (!enrollment) throw new Error("Enrollment insert failed");
  await tx.insert(enrollmentSegments).values({
    academyId,
    enrollmentId: enrollment.id,
    cohortId: cohort.id,
    price: cohort.price,
    startsOn: cohort.startsOn,
    endsOn: cohort.endsOn,
    enteredOn: cohort.startsOn,
  });
  return enrollment;
}

export async function balances(
  academyId: string,
  studentId: string,
  tx?: Reader,
) {
  if (tx) return readBalances(academyId, studentId, tx);
  return db.transaction(
    (snapshot) => readBalances(academyId, studentId, snapshot),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
