import {
  pgTable,
  uuid,
  text,
  numeric,
  timestamp,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { enrollments } from "./enrollments.js";
import { users } from "./users.js";
export const creditTransfers = pgTable(
  "credit_transfers",
  {
    ...scopedColumns(),
    studentId: uuid("student_id").notNull(),
    fromEnrollmentId: uuid("from_enrollment_id").notNull(),
    toEnrollmentId: uuid("to_enrollment_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
    status: text("status").notNull().default("active"),
    reversedAt: timestamp("reversed_at", { withTimezone: true }),
    reversedBy: uuid("reversed_by").references(() => users.id),
    reverseReason: text("reverse_reason"),
  },
  (t) => [
    unique("credit_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.fromEnrollmentId, t.studentId],
      foreignColumns: [
        enrollments.academyId,
        enrollments.id,
        enrollments.studentId,
      ],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.toEnrollmentId, t.studentId],
      foreignColumns: [
        enrollments.academyId,
        enrollments.id,
        enrollments.studentId,
      ],
    }).onDelete("cascade"),
    check(
      "credit_amount",
      sql`${t.amount}>0 and ${t.fromEnrollmentId} <> ${t.toEnrollmentId}`,
    ),
    check(
      "credit_status",
      sql`(${t.status}='active' and ${t.reversedAt} is null and ${t.reversedBy} is null and ${t.reverseReason} is null) or (${t.status}='reversed' and ${t.reversedAt} is not null and ${t.reversedBy} is not null and ${t.reverseReason} is not null)`,
    ),
  ],
);
