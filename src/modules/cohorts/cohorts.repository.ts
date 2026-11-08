import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { cohorts } from "../../db/schema/cohorts.js";
import { HttpError } from "../../shared/http.js";
import type { CreateInput, UpdateInput } from "./cohorts.validator.js";
export async function list(academyId: string, limit: number, offset: number) {
  return db
    .select()
    .from(cohorts)
    .where(eq(cohorts.academyId, academyId))
    .orderBy(cohorts.createdAt, cohorts.id)
    .limit(limit)
    .offset(offset);
}
export async function get(academyId: string, id: string) {
  const [row] = await db
    .select()
    .from(cohorts)
    .where(and(eq(cohorts.academyId, academyId), eq(cohorts.id, id)));
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
export async function create(academyId: string, input: CreateInput) {
  const [row] = await db
    .insert(cohorts)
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
    .update(cohorts)
    .set(input)
    .where(and(eq(cohorts.academyId, academyId), eq(cohorts.id, id)))
    .returning();
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}
