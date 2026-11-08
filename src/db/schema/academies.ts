import { sql } from "drizzle-orm";
import { pgTable, uuid, text, check } from "drizzle-orm/pg-core";

export const academies = pgTable(
  "academies",
  {
    currency: text("currency").notNull().default("ILS"),
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
  },
  (t) => [check("academies_currency", sql`${t.currency}='ILS'`)],
);
