import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  students,
  receipts,
  receiptAllocations,
  refunds,
  teacherPayments,
  expenses,
  enrollments,
  enrollmentEvents,
  enrollmentSegments,
  academies,
} from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
import { cents, decimal } from "../../shared/money.js";
import { safeMovement } from "../../shared/ledger.js";
import { balances } from "../enrollments/enrollments.repository.js";
import { studentMovements } from "../settlements/settlements.repository.js";
export async function studentStatement(academyId: string, studentId: string) {
  return db.transaction(
    async (tx) => {
      const [student] = await tx
        .select()
        .from(students)
        .where(
          and(eq(students.academyId, academyId), eq(students.id, studentId)),
        );
      if (!student) throw new HttpError(404, "Student not found");
      const rows = await balances(academyId, studentId, tx);
      const payments = await tx
        .select()
        .from(receipts)
        .where(
          and(
            eq(receipts.academyId, academyId),
            eq(receipts.studentId, studentId),
          ),
        )
        .orderBy(receipts.createdAt, receipts.id);
      const allocations = await tx
        .select()
        .from(receiptAllocations)
        .where(
          and(
            eq(receiptAllocations.academyId, academyId),
            eq(receiptAllocations.studentId, studentId),
          ),
        );
      const movements = await studentMovements(academyId, studentId, tx);
      const events = await tx
        .select({ event: enrollmentEvents })
        .from(enrollmentEvents)
        .innerJoin(
          enrollments,
          and(
            eq(enrollments.academyId, academyId),
            eq(enrollments.id, enrollmentEvents.enrollmentId),
          ),
        )
        .where(
          and(
            eq(enrollmentEvents.academyId, academyId),
            eq(enrollments.studentId, studentId),
          ),
        )
        .orderBy(enrollmentEvents.createdAt, enrollmentEvents.id);
      const segments = await tx
        .select({ segment: enrollmentSegments })
        .from(enrollmentSegments)
        .innerJoin(
          enrollments,
          and(
            eq(enrollments.academyId, academyId),
            eq(enrollments.id, enrollmentSegments.enrollmentId),
          ),
        )
        .where(
          and(
            eq(enrollmentSegments.academyId, academyId),
            eq(enrollments.studentId, studentId),
          ),
        )
        .orderBy(enrollmentSegments.createdAt, enrollmentSegments.id);
      const sum = (key: "fee" | "applied" | "outstanding" | "credit") =>
        decimal(rows.reduce((total, row) => total + cents(row[key]), 0n));
      return {
        student,
        currency: "ILS",
        enrollments: rows,
        receipts: payments.map(safeMovement),
        allocations,
        creditTransfers: movements.creditTransfers.map(safeMovement),
        refunds: movements.refunds.map(safeMovement),
        events: events.map((r) => safeMovement(r.event)),
        segments: segments.map((r) => r.segment),
        totals: {
          fee: sum("fee"),
          applied: sum("applied"),
          outstanding: sum("outstanding"),
          credit: sum("credit"),
        },
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
export async function outstanding(
  academyId: string,
  limit: number,
  offset: number,
) {
  const result = await db.execute(sql`
 WITH paid AS (SELECT a.enrollment_id, sum(a.amount) amount FROM receipt_allocations a JOIN receipts r ON r.id=a.receipt_id AND r.academy_id=a.academy_id WHERE a.academy_id=${academyId} AND r.status='confirmed' GROUP BY a.enrollment_id),
 incoming AS (SELECT to_enrollment_id id,sum(amount) amount FROM credit_transfers WHERE academy_id=${academyId} AND status='active' GROUP BY to_enrollment_id),
 outgoing AS (SELECT from_enrollment_id id,sum(amount) amount FROM credit_transfers WHERE academy_id=${academyId} AND status='active' GROUP BY from_enrollment_id),
 refunded AS (SELECT enrollment_id id,sum(amount) amount FROM refunds WHERE academy_id=${academyId} AND status='paid' GROUP BY enrollment_id),
 balances AS (SELECT e.student_id,e.fee - coalesce(p.amount,0)-coalesce(i.amount,0)+coalesce(o.amount,0)+coalesce(r.amount,0) amount FROM enrollments e LEFT JOIN paid p ON p.enrollment_id=e.id LEFT JOIN incoming i ON i.id=e.id LEFT JOIN outgoing o ON o.id=e.id LEFT JOIN refunded r ON r.id=e.id WHERE e.academy_id=${academyId})
 SELECT s.id AS "studentId",s.name,s.phone,sum(greatest(b.amount,0))::text AS outstanding,sum(greatest(-b.amount,0))::text AS credit
 FROM balances b JOIN students s ON s.id=b.student_id AND s.academy_id=${academyId}
 GROUP BY s.id,s.name,s.phone HAVING sum(greatest(b.amount,0))>0 ORDER BY s.name,s.id LIMIT ${limit} OFFSET ${offset}`);
  return result.rows;
}
export async function monthly(academyId: string, month: string) {
  const start = month + "-01";
  const [year, number] = month.split("-").map(Number);
  const end =
    number === 12
      ? `${year! + 1}-01-01`
      : `${year}-${String(number! + 1).padStart(2, "0")}-01`;
  return db.transaction(
    async (tx) => {
      const received = await tx
        .select({ amount: receipts.amount, method: receipts.method })
        .from(receipts)
        .where(
          and(
            eq(receipts.academyId, academyId),
            eq(receipts.status, "confirmed"),
            gte(receipts.paidOn, start),
            lt(receipts.paidOn, end),
          ),
        );
      const refunded = await tx
        .select({ amount: refunds.amount })
        .from(refunds)
        .where(
          and(
            eq(refunds.academyId, academyId),
            gte(refunds.paidOn, start),
            lt(refunds.paidOn, end),
          ),
        );
      const returned = await tx
        .select({ amount: refunds.amount })
        .from(refunds)
        .where(
          and(
            eq(refunds.academyId, academyId),
            eq(refunds.status, "reversed"),
            gte(refunds.returnedOn, start),
            lt(refunds.returnedOn, end),
          ),
        );
      const paid = await tx
        .select({ amount: teacherPayments.amount })
        .from(teacherPayments)
        .where(
          and(
            eq(teacherPayments.academyId, academyId),
            eq(teacherPayments.status, "paid"),
            gte(teacherPayments.paidOn, start),
            lt(teacherPayments.paidOn, end),
          ),
        );
      const operating = await tx
        .select({ amount: expenses.amount })
        .from(expenses)
        .where(
          and(
            eq(expenses.academyId, academyId),
            eq(expenses.status, "posted"),
            gte(expenses.paidOn, start),
            lt(expenses.paidOn, end),
          ),
        );
      const sum = (rows: { amount: string }[]) =>
        rows.reduce((total, row) => total + cents(row.amount), 0n);
      return {
        month,
        currency: "ILS",
        receipts: decimal(sum(received)),
        receiptsByMethod: Object.fromEntries(
          ["cash", "bank", "card"].map((method) => [
            method,
            decimal(sum(received.filter((r) => r.method === method))),
          ]),
        ),
        refunds: decimal(sum(refunded)),
        refundReturns: decimal(sum(returned)),
        teacherPayments: decimal(sum(paid)),
        expenses: decimal(sum(operating)),
        netCashMovement: decimal(
          sum(received) +
            sum(returned) -
            sum(refunded) -
            sum(paid) -
            sum(operating),
        ),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
