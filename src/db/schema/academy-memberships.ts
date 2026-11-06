import { pgTable, pgEnum, uuid, primaryKey } from "drizzle-orm/pg-core";
import { academies } from "./academies.js";
import { users } from "./users.js";

export const academyRole = pgEnum("academy_role", ["manager", "accountant"]);
export const academyMemberships = pgTable(
  "academy_memberships",
  {
    academyId: uuid("academy_id")
      .notNull()
      .references(() => academies.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: academyRole("role").notNull(),
  },
  (table) => [primaryKey({ columns: [table.academyId, table.userId] })],
);
