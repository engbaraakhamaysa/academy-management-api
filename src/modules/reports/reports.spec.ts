import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { fixture } from "../../../spec/fixtures.js";
import { financialFixture } from "../../../spec/financial-fixtures.js";
import { teacherFixture } from "../../../spec/teacher-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
import { confirm } from "../receipts/receipts.service.js";
import {
  change,
  applyCredit,
  refund,
  reverseRefund,
} from "../settlements/settlements.service.js";
import { logTime, pay } from "../teachers/teachers.service.js";
import { create as expense } from "../expenses/expenses.repository.js";
import { db } from "../../db/client.js";
import { cohorts } from "../../db/schema/index.js";
describe("Statements and cash reports", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let finance: Awaited<ReturnType<typeof financialFixture>>;
  let manager: string;
  let accountant: string;
  beforeEach(async () => {
    data = await fixture();
    finance = await financialFixture(data.academyId);
    manager = await issueCredential(data.managerId);
    accountant = await issueCredential(data.accountantId);
  });
  const base = () => `/academies/${data.academyId}`;
  it("reconciles cash flows while excluding internal credit from receipts", async () => {
    await confirm(data.academyId, data.managerId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      amount: "1000.00",
      method: "cash",
      paidOn: "2026-01-01",
    });
    const [cheaper] = await db
      .insert(cohorts)
      .values({
        academyId: data.academyId,
        courseId: finance.course.id,
        name: "Cheaper",
        price: "600.00",
        startsOn: "2026-01-01",
        endsOn: "2026-01-11",
        trainingType: "regular",
      })
      .returning();
    await change(data.academyId, data.managerId, finance.first.id, "transfer", {
      requestId: randomUUID(),
      effectiveOn: "2026-01-05",
      reason: "Change",
      cohortId: cheaper!.id,
    });
    await applyCredit(data.academyId, data.accountantId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      fromEnrollmentId: finance.first.id,
      toEnrollmentId: finance.second.id,
      amount: "200.00",
    });
    const returned = await refund(data.academyId, data.managerId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      enrollmentId: finance.first.id,
      amount: "100.00",
      paidOn: "2026-01-06",
      reason: "Refund",
    });
    await reverseRefund(
      data.academyId,
      data.managerId,
      returned.id,
      "Cash recovered",
      "2026-02-01",
    );
    const teacher = await teacherFixture(data.academyId, finance.cohort.id);
    await logTime(data.academyId, data.managerId, {
      requestId: randomUUID(),
      teacherId: teacher.teacher.id,
      assignmentId: teacher.assignment.id,
      taughtOn: "2026-01-02",
      minutes: 90,
    });
    await pay(data.academyId, data.managerId, {
      requestId: randomUUID(),
      teacherId: teacher.teacher.id,
      amount: "50.00",
      paidOn: "2026-01-03",
      method: "cash",
    });
    await expense(data.academyId, data.managerId, {
      requestId: randomUUID(),
      amount: "25.00",
      paidOn: "2026-01-04",
      method: "bank",
      category: "Supplies",
      description: "Paper",
    });
    const january = await request(app)
      .get(`${base()}/reports/monthly`)
      .query({ month: "2026-01" })
      .auth(accountant, { type: "bearer" })
      .expect(200);
    expect(january.body).toEqual({
      month: "2026-01",
      currency: "ILS",
      receipts: "1000.00",
      receiptsByMethod: { cash: "1000.00", bank: "0.00", card: "0.00" },
      refunds: "100.00",
      refundReturns: "0.00",
      teacherPayments: "50.00",
      expenses: "25.00",
      netCashMovement: "825.00",
    });
    const february = await request(app)
      .get(`${base()}/reports/monthly`)
      .query({ month: "2026-02" })
      .auth(manager, { type: "bearer" })
      .expect(200);
    expect(february.body.refundReturns).toBe("100.00");
    expect(february.body.netCashMovement).toBe("100.00");
    const statement = await request(app)
      .get(`${base()}/students/${finance.student.id}/statement`)
      .auth(accountant, { type: "bearer" })
      .expect(200);
    expect(statement.body.totals).toEqual({
      fee: "1100.00",
      applied: "1000.00",
      outstanding: "300.00",
      credit: "200.00",
    });
    expect(statement.body.events.length).toBe(1);
    expect(statement.body.creditTransfers.length).toBe(1);
    const outstanding = await request(app)
      .get(`${base()}/reports/outstanding`)
      .auth(manager, { type: "bearer" })
      .expect(200);
    expect(outstanding.body.items[0].outstanding).toBe("300.00");
    expect(outstanding.body.items[0].credit).toBe("200.00");
  });
  it("includes current balances for both roles and isolates every report", async () => {
    const other = await financialFixture(data.otherAcademyId);
    for (const token of [manager, accountant]) {
      const result = await request(app)
        .get(`${base()}/reports/outstanding`)
        .auth(token, { type: "bearer" })
        .expect(200);
      expect(result.body.items.length).toBe(1);
      expect(result.body.items[0].studentId).toBe(finance.student.id);
      await request(app)
        .get(`${base()}/students/${other.student.id}/statement`)
        .auth(token, { type: "bearer" })
        .expect(404);
      await request(app)
        .get(`/academies/${data.otherAcademyId}/reports/monthly`)
        .query({ month: "2026-01" })
        .auth(token, { type: "bearer" })
        .expect(403);
    }
    await request(app)
      .get(`${base()}/reports/monthly`)
      .query({ month: "2026-01" })
      .expect(401);
    await request(app)
      .get(`${base()}/reports/monthly`)
      .query({ month: "2026-13" })
      .auth(manager, { type: "bearer" })
      .expect(400);
  });
});
