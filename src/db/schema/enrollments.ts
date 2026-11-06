import {
  pgTable,
  uuid,
  numeric,
  text,
  unique,
  foreignKey,
  check,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { students } from "./students.js";
import { cohorts } from "./cohorts.js";
export const enrollments = pgTable(
  "enrollments",
  {
    ...scopedColumns(),
    studentId: uuid("student_id").notNull(),
    courseId: uuid("course_id").notNull(),
    cohortId: uuid("cohort_id").notNull(),
    fee: numeric("fee", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("active"),
  },
  (t) => [
    unique("enrollments_scope").on(t.academyId, t.id),
    unique("enrollments_student_scope").on(t.academyId, t.id, t.studentId),
    foreignKey({
      columns: [t.academyId, t.studentId],
      foreignColumns: [students.academyId, students.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.cohortId, t.courseId],
      foreignColumns: [cohorts.academyId, cohorts.id, cohorts.courseId],
    }).onDelete("cascade"),
    check("enrollments_fee", sql`${t.fee} >= 0`),
    check(
      "enrollments_status",
      sql`${t.status} in ('active','withdrawn','switched')`,
    ),
    uniqueIndex("enrollments_active_course")
      .on(t.academyId, t.studentId, t.courseId)
      .where(sql`${t.status} = 'active'`),
  ],
);
