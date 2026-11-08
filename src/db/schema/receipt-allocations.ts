import {
  pgTable,
  uuid,
  numeric,
  primaryKey,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { academies } from "./academies.js";
import { enrollments } from "./enrollments.js";
import { receipts } from "./receipts.js";
export const receiptAllocations = pgTable(
  "receipt_allocations",
  {
    academyId: uuid("academy_id")
      .notNull()
      .references(() => academies.id, { onDelete: "cascade" }),
    receiptId: uuid("receipt_id").notNull(),
    enrollmentId: uuid("enrollment_id").notNull(),
    studentId: uuid("student_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.receiptId, t.enrollmentId] }),
    foreignKey({
      columns: [t.academyId, t.receiptId, t.studentId],
      foreignColumns: [receipts.academyId, receipts.id, receipts.studentId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.academyId, t.enrollmentId, t.studentId],
      foreignColumns: [
        enrollments.academyId,
        enrollments.id,
        enrollments.studentId,
      ],
    }).onDelete("cascade"),
    check("allocations_amount", sql`${t.amount} > 0`),
  ],
);
