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
import { courses } from "./courses.js";
export const cohorts = pgTable(
  "cohorts",
  {
    ...scopedColumns(),
    name: text("name").notNull(),
    courseId: uuid("course_id").notNull(),
    price: numeric("price", { precision: 14, scale: 2 }).notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    trainingType: text("training_type").notNull(),
  },
  (t) => [
    unique("cohorts_academy_id_unique").on(t.academyId, t.id),
    unique("cohorts_course_scope").on(t.academyId, t.id, t.courseId),
    foreignKey({
      columns: [t.academyId, t.courseId],
      foreignColumns: [courses.academyId, courses.id],
    }).onDelete("cascade"),
    check("cohorts_price_positive", sql`${t.price} > 0`),
    check("cohorts_dates", sql`${t.endsOn} > ${t.startsOn}`),
    check("cohorts_type", sql`${t.trainingType} in ('regular','intensive')`),
  ],
);
