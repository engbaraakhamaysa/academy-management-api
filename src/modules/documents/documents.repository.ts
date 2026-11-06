import { eq, and } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  academies,
  students,
  teachers,
  receipts,
  receiptAllocations,
  refunds,
  teacherPayments,
} from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
export async function source(
  academyId: string,
  id: string,
  kind: "receipt" | "refund" | "teacher-payment",
) {
  return db.transaction(
    async (tx) => {
      const [academy] = await tx
        .select()
        .from(academies)
        .where(eq(academies.id, academyId));
      if (!academy) throw new HttpError(404, "Academy not found");
      if (kind === "receipt") {
        const [receipt] = await tx
          .select({ record: receipts, person: students })
          .from(receipts)
          .innerJoin(
            students,
            and(
              eq(students.academyId, academyId),
              eq(students.id, receipts.studentId),
            ),
          )
          .where(and(eq(receipts.academyId, academyId), eq(receipts.id, id)));
        if (!receipt) throw new HttpError(404, "Receipt not found");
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
        return {
          academy,
          person: receipt.person,
          record: receipt.record,
          allocations,
        };
      }
      if (kind === "refund") {
        const [refund] = await tx
          .select({ record: refunds, person: students })
          .from(refunds)
          .innerJoin(
            students,
            and(
              eq(students.academyId, academyId),
              eq(students.id, refunds.studentId),
            ),
          )
          .where(and(eq(refunds.academyId, academyId), eq(refunds.id, id)));
        if (!refund) throw new HttpError(404, "Refund not found");
        return { academy, ...refund, allocations: [] };
      }
      const [payment] = await tx
        .select({ record: teacherPayments, person: teachers })
        .from(teacherPayments)
        .innerJoin(
          teachers,
          and(
            eq(teachers.academyId, academyId),
            eq(teachers.id, teacherPayments.teacherId),
          ),
        )
        .where(
          and(
            eq(teacherPayments.academyId, academyId),
            eq(teacherPayments.id, id),
          ),
        );
      if (!payment) throw new HttpError(404, "Teacher payment not found");
      return { academy, ...payment, allocations: [] };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
