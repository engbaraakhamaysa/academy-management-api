import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { academies, expenses } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
import type { Reader } from "../enrollments/enrollments.repository.js";
import type { ExpenseInput } from "./expenses.validator.js";
import { safeMovement } from "../../shared/ledger.js";
export async function get(academyId: string, id: string, tx: Reader = db) {
  const [row] = await tx
    .select()
    .from(expenses)
    .where(and(eq(expenses.academyId, academyId), eq(expenses.id, id)));
  if (!row) throw new HttpError(404, "Expense not found");
  return safeMovement(row);
}
export async function list(academyId: string, limit: number, offset: number) {
  const rows = await db
    .select()
    .from(expenses)
    .where(eq(expenses.academyId, academyId))
    .orderBy(expenses.createdAt, expenses.id)
    .limit(limit)
    .offset(offset);
  return rows.map(safeMovement);
}
export async function create(
  academyId: string,
  userId: string,
  input: ExpenseInput,
) {
  const requestHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  return db.transaction(async (tx) => {
    await tx
      .select({ id: academies.id })
      .from(academies)
      .where(eq(academies.id, academyId))
      .for("update");
    const [existing] = await tx
      .select()
      .from(expenses)
      .where(
        and(
          eq(expenses.academyId, academyId),
          eq(expenses.requestId, input.requestId),
        ),
      );
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new HttpError(409, "Idempotency key already used");
      return safeMovement(existing);
    }
    const [row] = await tx
      .insert(expenses)
      .values({ ...input, academyId, createdBy: userId, requestHash })
      .returning();
    return safeMovement(row!);
  });
}
export async function voidExpense(
  academyId: string,
  userId: string,
  id: string,
  reason: string,
) {
  const [row] = await db
    .update(expenses)
    .set({
      status: "void",
      voidReason: reason,
      voidedBy: userId,
      voidedAt: new Date(),
    })
    .where(
      and(
        eq(expenses.academyId, academyId),
        eq(expenses.id, id),
        eq(expenses.status, "posted"),
      ),
    )
    .returning();
  if (!row) {
    await get(academyId, id);
    throw new HttpError(409, "Expense already void");
  }
  return safeMovement(row);
}
