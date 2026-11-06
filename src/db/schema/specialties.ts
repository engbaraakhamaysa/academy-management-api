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
export const specialties = pgTable(
  "specialties",
  { ...scopedColumns(), name: text("name").notNull() },
  (t) => [unique("specialties_academy_id_unique").on(t.academyId, t.id)],
);
