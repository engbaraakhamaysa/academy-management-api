import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { receipts, receiptAllocations } from "../../db/schema/index.js";
import type {
  Reader,
  Transaction,
} from "../enrollments/enrollments.repository.js";
import { HttpError } from "../../shared/http.js";
export async function get(academyId: string, id: string, tx: Reader = db) {
  const [row] = await tx
    .select()
    .from(receipts)
    .where(and(eq(receipts.academyId, academyId), eq(receipts.id, id)));
  if (!row) throw new HttpError(404, "Receipt not found");
  const allocations = await tx
    .select({
      enrollmentId: receiptAllocations.enrollmentId,
      amount: receiptAllocations.amount,
    })
    .from(receiptAllocations)
    .where(
      and(
        eq(receiptAllocations.academyId, academyId),
        eq(receiptAllocations.receiptId, id),
      ),
    );
  const { requestHash: _hash, ...safe } = row;
  return { ...safe, receiptNo: `R-${row.id}`, allocations };
}
export async function findRequest(
  tx: Transaction,
  academyId: string,
  requestId: string,
) {
  const [row] = await tx
    .select()
    .from(receipts)
    .where(
      and(eq(receipts.academyId, academyId), eq(receipts.requestId, requestId)),
    );
  return row;
}
export async function list(
  academyId: string,
  limit: number,
  offset: number,
  studentId?: string,
) {
  return db
    .select({
      id: receipts.id,
      studentId: receipts.studentId,
      amount: receipts.amount,
      method: receipts.method,
      paidOn: receipts.paidOn,
      status: receipts.status,
    })
    .from(receipts)
    .where(
      and(
        eq(receipts.academyId, academyId),
        studentId ? eq(receipts.studentId, studentId) : undefined,
      ),
    )
    .orderBy(receipts.createdAt, receipts.id)
    .limit(limit)
    .offset(offset);
}
export async function insert(
  tx: Transaction,
  values: typeof receipts.$inferInsert,
  allocations: { enrollmentId: string; amount: string }[],
) {
  const [row] = await tx.insert(receipts).values(values).returning();
  if (!row) throw new Error("Receipt insert failed");
  await tx.insert(receiptAllocations).values(
    allocations.map((a) => ({
      ...a,
      academyId: values.academyId,
      receiptId: row.id,
      studentId: values.studentId,
    })),
  );
  return get(values.academyId, row.id, tx);
}
export async function markVoid(
  tx: Transaction,
  academyId: string,
  id: string,
  userId: string,
  reason: string,
) {
  await tx
    .update(receipts)
    .set({
      status: "void",
      voidedBy: userId,
      voidReason: reason,
      voidedAt: new Date(),
    })
    .where(and(eq(receipts.academyId, academyId), eq(receipts.id, id)));
  return get(academyId, id, tx);
}
