import { createHash } from "node:crypto";
import {
  students,
  specialties,
  courses,
  cohorts,
  enrollments,
  enrollmentSegments,
  receipts,
  receiptAllocations,
  teachers,
  cohortTeachers,
} from "./schema/index.js";
import type { Transaction } from "../modules/enrollments/enrollments.repository.js";
export async function seedDemo(
  tx: Transaction,
  academyId: string,
  managerId: string,
  suffix: "one" | "two",
) {
  const digit = suffix === "one" ? "1" : "2";
  const id = (prefix: string) =>
    `${prefix}0000000-0000-4000-8000-00000000000${digit}`;
  await tx
    .insert(students)
    .values({
      id: id("2"),
      academyId,
      name: `Demo student ${suffix}`,
      phone: "0599000000",
    })
    .onConflictDoNothing();
  await tx
    .insert(specialties)
    .values({ id: id("3"), academyId, name: "Technology" })
    .onConflictDoNothing();
  await tx
    .insert(courses)
    .values({
      id: id("4"),
      academyId,
      specialtyId: id("3"),
      name: "Web development",
    })
    .onConflictDoNothing();
  await tx
    .insert(cohorts)
    .values({
      id: id("5"),
      academyId,
      courseId: id("4"),
      name: "November regular",
      price: "1000.00",
      startsOn: "2026-11-01",
      endsOn: "2026-12-01",
      trainingType: "regular",
    })
    .onConflictDoNothing();
  await tx
    .insert(enrollments)
    .values({
      id: id("6"),
      academyId,
      studentId: id("2"),
      courseId: id("4"),
      cohortId: id("5"),
      fee: "1000.00",
    })
    .onConflictDoNothing();
  await tx
    .insert(enrollmentSegments)
    .values({
      id: id("7"),
      academyId,
      enrollmentId: id("6"),
      cohortId: id("5"),
      price: "1000.00",
      startsOn: "2026-11-01",
      endsOn: "2026-12-01",
      enteredOn: "2026-11-01",
    })
    .onConflictDoNothing();
  const payment = {
    requestId: id("b"),
    studentId: id("2"),
    amount: "250.00",
    method: "cash",
    paidOn: "2026-11-01",
  };
  await tx
    .insert(receipts)
    .values({
      ...payment,
      id: id("a"),
      academyId,
      createdBy: managerId,
      requestHash: createHash("sha256")
        .update(JSON.stringify(payment))
        .digest("hex"),
    })
    .onConflictDoNothing();
  await tx
    .insert(receiptAllocations)
    .values({
      academyId,
      studentId: id("2"),
      receiptId: id("a"),
      enrollmentId: id("6"),
      amount: "250.00",
    })
    .onConflictDoNothing();
  await tx
    .insert(teachers)
    .values({
      id: id("8"),
      academyId,
      name: `Demo teacher ${suffix}`,
      phone: "0599111111",
    })
    .onConflictDoNothing();
  await tx
    .insert(cohortTeachers)
    .values({
      id: id("9"),
      academyId,
      teacherId: id("8"),
      cohortId: id("5"),
      hourlyRate: "60.00",
    })
    .onConflictDoNothing();
}
