import {
  pgTable,
  uuid,
  text,
  numeric,
  date,
  timestamp,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { enrollments } from "./enrollments.js";
import { users } from "./users.js";
export const refunds = pgTable(
  "refunds",
  {
    ...scopedColumns(),
    studentId: uuid("student_id").notNull(),
    enrollmentId: uuid("enrollment_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paidOn: date("paid_on").notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
    status: text("status").notNull().default("paid"),
    reversedAt: timestamp("reversed_at", { withTimezone: true }),
    reversedBy: uuid("reversed_by").references(() => users.id),
    returnedOn: date("returned_on"),
    reverseReason: text("reverse_reason"),
  },
  (t) => [
    unique("refund_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.enrollmentId, t.studentId],
      foreignColumns: [
        enrollments.academyId,
        enrollments.id,
        enrollments.studentId,
      ],
    }).onDelete("cascade"),
    check("refund_amount", sql`${t.amount}>0`),
    check(
      "refund_status",
      sql`(${t.status}='paid' and ${t.reversedAt} is null and ${t.reversedBy} is null and ${t.returnedOn} is null and ${t.reverseReason} is null) or (${t.status}='reversed' and ${t.reversedAt} is not null and ${t.reversedBy} is not null and ${t.returnedOn} >= ${t.paidOn} and ${t.reverseReason} is not null)`,
    ),
  ],
);
