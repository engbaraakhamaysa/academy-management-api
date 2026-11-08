import {
  pgTable,
  uuid,
  numeric,
  date,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { enrollments } from "./enrollments.js";
import { cohorts } from "./cohorts.js";
export const enrollmentSegments = pgTable(
  "enrollment_segments",
  {
    ...scopedColumns(),
    enrollmentId: uuid("enrollment_id").notNull(),
    cohortId: uuid("cohort_id").notNull(),
    price: numeric("price", { precision: 14, scale: 2 }).notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    enteredOn: date("entered_on").notNull(),
    exitedOn: date("exited_on"),
  },
  (t) => [
    unique("segments_scope").on(t.academyId, t.id),
    foreignKey({
      columns: [t.academyId, t.enrollmentId],
      foreignColumns: [enrollments.academyId, enrollments.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.cohortId],
      foreignColumns: [cohorts.academyId, cohorts.id],
    }).onDelete("cascade"),
    check(
      "segments_dates",
      sql`${t.endsOn} > ${t.startsOn} and (${t.exitedOn} is null or ${t.exitedOn} >= ${t.enteredOn})`,
    ),
    check("segments_price", sql`${t.price} > 0`),
  ],
);
