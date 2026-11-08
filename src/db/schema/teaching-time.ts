import {
  pgTable,
  uuid,
  numeric,
  integer,
  date,
  text,
  unique,
  foreignKey,
  check,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { cohortTeachers } from "./cohort-teachers.js";
import { users } from "./users.js";
export const teachingTime = pgTable(
  "teaching_time",
  {
    ...scopedColumns(),
    teacherId: uuid("teacher_id").notNull(),
    assignmentId: uuid("assignment_id").notNull(),
    taughtOn: date("taught_on").notNull(),
    minutes: integer("minutes").notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 14, scale: 2 }).notNull(),
    earned: numeric("earned", { precision: 14, scale: 2 }).notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
    status: text("status").notNull().default("posted"),
    voidReason: text("void_reason"),
    voidedBy: uuid("voided_by").references(() => users.id),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
  },
  (t) => [
    unique("time_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.assignmentId, t.teacherId],
      foreignColumns: [
        cohortTeachers.academyId,
        cohortTeachers.id,
        cohortTeachers.teacherId,
      ],
    }).onDelete("cascade"),
    check(
      "time_values",
      sql`${t.minutes}>0 and ${t.minutes}<=1440 and ${t.hourlyRate}>0 and ${t.earned}>=0`,
    ),
    check(
      "time_status",
      sql`(${t.status}='posted' and ${t.voidReason} is null and ${t.voidedBy} is null and ${t.voidedAt} is null) or (${t.status}='void' and ${t.voidReason} is not null and ${t.voidedBy} is not null and ${t.voidedAt} is not null)`,
    ),
  ],
);
