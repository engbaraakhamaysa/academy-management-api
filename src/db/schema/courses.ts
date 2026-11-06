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
import { specialties } from "./specialties.js";
export const courses = pgTable(
  "courses",
  {
    ...scopedColumns(),
    name: text("name").notNull(),
    specialtyId: uuid("specialty_id").notNull(),
  },
  (t) => [
    unique("courses_academy_id_unique").on(t.academyId, t.id),
    foreignKey({
      columns: [t.academyId, t.specialtyId],
      foreignColumns: [specialties.academyId, specialties.id],
    }).onDelete("cascade"),
  ],
);
