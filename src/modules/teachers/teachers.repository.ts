import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { teachers } from "../../db/schema/teachers.js";
import { HttpError } from "../../shared/http.js";
import type { CreateInput, UpdateInput } from "./teachers.validator.js";
export async function list(academyId: string, limit: number, offset: number) {
  return db
    .select()
    .from(teachers)
    .where(eq(teachers.academyId, academyId))
    .orderBy(teachers.createdAt, teachers.id)
    .limit(limit)
    .offset(offset);
}
export async function get(academyId: string, id: string) {
  const [row] = await db
    .select()
    .from(teachers)
    .where(and(eq(teachers.academyId, academyId), eq(teachers.id, id)));
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
export async function create(academyId: string, input: CreateInput) {
  const [row] = await db
    .insert(teachers)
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
    .update(teachers)
    .set(input)
    .where(and(eq(teachers.academyId, academyId), eq(teachers.id, id)))
    .returning();
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
