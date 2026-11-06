import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { courses } from "../../db/schema/courses.js";
import { HttpError } from "../../shared/http.js";
import type { CreateInput, UpdateInput } from "./courses.validator.js";
export async function list(academyId: string, limit: number, offset: number) {
  return db
    .select()
    .from(courses)
    .where(eq(courses.academyId, academyId))
    .orderBy(courses.createdAt, courses.id)
    .limit(limit)
    .offset(offset);
}
export async function get(academyId: string, id: string) {
  const [row] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.academyId, academyId), eq(courses.id, id)));
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
export async function create(academyId: string, input: CreateInput) {
  const [row] = await db
    .insert(courses)
    .values({ ...input, academyId })
    .returning();
  return row!;
}
export async function update(
  academyId: string,
  id: string,
  input: UpdateInput,
) {
  const [row] = await db
    .update(courses)
    .set(input)
    .where(and(eq(courses.academyId, academyId), eq(courses.id, id)))
    .returning();
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
