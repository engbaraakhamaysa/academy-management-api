import {
  pgTable,
  uuid,
  numeric,
  date,
  text,
  unique,
  check,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
import { users } from "./users.js";
export const expenses = pgTable(
  "expenses",
  {
    ...scopedColumns(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paidOn: date("paid_on").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    method: text("method").notNull(),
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
    unique("expenses_request").on(t.academyId, t.requestId),
    check("expenses_amount", sql`${t.amount}>0`),
    check("expenses_method", sql`${t.method} in ('cash','bank','card')`),
    check(
      "expenses_status",
      sql`(${t.status}='posted' and ${t.voidReason} is null and ${t.voidedBy} is null and ${t.voidedAt} is null) or (${t.status}='void' and ${t.voidReason} is not null and ${t.voidedBy} is not null and ${t.voidedAt} is not null)`,
    ),
  ],
);
