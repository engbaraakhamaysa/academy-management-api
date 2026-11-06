import {
  pgTable,
  uuid,
  text,
  numeric,
  date,
  unique,
  foreignKey,
} from "drizzle-orm/pg-core";
import { scopedColumns } from "../columns.js";
import { enrollments } from "./enrollments.js";
import { users } from "./users.js";
export const enrollmentEvents = pgTable(
  "enrollment_events",
  {
    ...scopedColumns(),
    enrollmentId: uuid("enrollment_id").notNull(),
    newEnrollmentId: uuid("new_enrollment_id"),
    kind: text("kind").notNull(),
    effectiveOn: date("effective_on").notNull(),
    feeBefore: numeric("fee_before", { precision: 14, scale: 2 }).notNull(),
    feeAfter: numeric("fee_after", { precision: 14, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
  },
  (t) => [
    unique("events_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.enrollmentId],
      foreignColumns: [enrollments.academyId, enrollments.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.newEnrollmentId],
      foreignColumns: [enrollments.academyId, enrollments.id],
    }).onDelete("cascade"),
  ],
);
