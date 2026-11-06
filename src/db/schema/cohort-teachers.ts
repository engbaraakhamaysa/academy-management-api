import {
  pgTable,
  uuid,
  numeric,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { teachers } from "./teachers.js";
import { cohorts } from "./cohorts.js";
export const cohortTeachers = pgTable(
  "cohort_teachers",
  {
    ...scopedColumns(),
    teacherId: uuid("teacher_id").notNull(),
    cohortId: uuid("cohort_id").notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    unique("assignments_scope").on(t.academyId, t.id, t.teacherId),
    unique("assignments_teacher_cohort").on(
      t.academyId,
      t.teacherId,
      t.cohortId,
    ),
    foreignKey({
      columns: [t.academyId, t.teacherId],
      foreignColumns: [teachers.academyId, teachers.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.cohortId],
      foreignColumns: [cohorts.academyId, cohorts.id],
    }).onDelete("cascade"),
    check("assignments_rate", sql`${t.hourlyRate}>0`),
  ],
);
