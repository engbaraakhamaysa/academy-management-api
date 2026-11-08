import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { specialties } from "../../db/schema/specialties.js";
import { HttpError } from "../../shared/http.js";
import type { CreateInput, UpdateInput } from "./specialties.validator.js";
export async function list(academyId: string, limit: number, offset: number) {
  return db
    .select()
    .from(specialties)
    .where(eq(specialties.academyId, academyId))
    .orderBy(specialties.createdAt, specialties.id)
    .limit(limit)
    .offset(offset);
}
export async function get(academyId: string, id: string) {
  const [row] = await db
    .select()
    .from(specialties)
    .where(and(eq(specialties.academyId, academyId), eq(specialties.id, id)));
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
export async function create(academyId: string, input: CreateInput) {
  const [row] = await db
    .insert(specialties)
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
    .update(specialties)
    .set(input)
    .where(and(eq(specialties.academyId, academyId), eq(specialties.id, id)))
    .returning();
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
