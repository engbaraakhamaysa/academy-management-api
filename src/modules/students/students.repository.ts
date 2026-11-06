import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { students } from "../../db/schema/students.js";
import { HttpError } from "../../shared/http.js";
import type { CreateInput, UpdateInput } from "./students.validator.js";
export async function list(academyId: string, limit: number, offset: number) {
  return db
    .select()
    .from(students)
    .where(eq(students.academyId, academyId))
    .orderBy(students.createdAt, students.id)
    .limit(limit)
    .offset(offset);
}
export async function get(academyId: string, id: string) {
  const [row] = await db
    .select()
    .from(students)
    .where(and(eq(students.academyId, academyId), eq(students.id, id)));
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
export async function create(academyId: string, input: CreateInput) {
  const [row] = await db
    .insert(students)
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
    .update(students)
    .set(input)
    .where(and(eq(students.academyId, academyId), eq(students.id, id)))
    .returning();
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
