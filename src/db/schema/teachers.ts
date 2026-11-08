import { pgTable, text, unique } from "drizzle-orm/pg-core";
import { scopedColumns } from "../columns.js";
export const teachers = pgTable(
  "teachers",
  {
    ...scopedColumns(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
  },
  (t) => [unique("teachers_scope").on(t.academyId, t.id)],
);
