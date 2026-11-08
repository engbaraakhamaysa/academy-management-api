import {
  pgTable,
  uuid,
  numeric,
  text,
  date,
  timestamp,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { students } from "./students.js";
import { users } from "./users.js";
export const receipts = pgTable(
  "receipts",
  {
    ...scopedColumns(),
    studentId: uuid("student_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    method: text("method").notNull(),
    paidOn: date("paid_on").notNull(),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    status: text("status").default("confirmed").notNull(),
    voidReason: text("void_reason"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id),
  },
  (t) => [
    unique("receipts_scope").on(t.academyId, t.id),
    unique("receipts_student_scope").on(t.academyId, t.id, t.studentId),
    unique("receipts_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.studentId],
      foreignColumns: [students.academyId, students.id],
    }).onDelete("cascade"),
    check("receipts_amount", sql`${t.amount} > 0`),
    check("receipts_method", sql`${t.method} in ('cash','bank','card')`),
    check(
      "receipts_status",
      sql`(${t.status} = 'confirmed' and ${t.voidReason} is null and ${t.voidedAt} is null and ${t.voidedBy} is null) or (${t.status} = 'void' and ${t.voidReason} is not null and ${t.voidedAt} is not null and ${t.voidedBy} is not null)`,
    ),
  ],
);
