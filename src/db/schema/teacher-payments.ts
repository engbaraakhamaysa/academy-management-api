import {
  pgTable,
  uuid,
  numeric,
  date,
  text,
  unique,
  foreignKey,
  check,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { teachers } from "./teachers.js";
import { users } from "./users.js";
export const teacherPayments = pgTable(
  "teacher_payments",
  {
    ...scopedColumns(),
    teacherId: uuid("teacher_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paidOn: date("paid_on").notNull(),
    method: text("method").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    requestHash: text("request_hash").notNull(),
    status: text("status").notNull().default("paid"),
    voidReason: text("void_reason"),
    voidedBy: uuid("voided_by").references(() => users.id),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
  },
  (t) => [
    unique("teacher_payments_request").on(t.academyId, t.requestId),
    foreignKey({
      columns: [t.academyId, t.teacherId],
      foreignColumns: [teachers.academyId, teachers.id],
    }).onDelete("cascade"),
    check("teacher_payments_amount", sql`${t.amount}>0`),
    check(
      "teacher_payments_method",
      sql`${t.method} in ('cash','bank','card')`,
    ),
    check(
      "teacher_payments_status",
      sql`(${t.status}='paid' and ${t.voidReason} is null and ${t.voidedBy} is null and ${t.voidedAt} is null) or (${t.status}='void' and ${t.voidReason} is not null and ${t.voidedBy} is not null and ${t.voidedAt} is not null)`,
    ),
  ],
);
