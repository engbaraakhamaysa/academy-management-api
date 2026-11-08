import {
  pgTable,
  text,
  uuid,
  numeric,
  date,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { scopedColumns } from "../columns.js";
export const students = pgTable(
  "students",
  {
    ...scopedColumns(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
  },
  (t) => [unique("students_academy_id_unique").on(t.academyId, t.id)],
);
