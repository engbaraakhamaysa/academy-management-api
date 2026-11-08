import { uuid, timestamp, boolean } from "drizzle-orm/pg-core";
import { academies } from "./schema/academies.js";
export function scopedColumns() {
  return {
    id: uuid("id").defaultRandom().primaryKey(),
    academyId: uuid("academy_id")
      .notNull()
      .references(() => academies.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    active: boolean("active").default(true).notNull(),
  };
}
