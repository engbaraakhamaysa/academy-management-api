import request from "supertest";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { students } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { financialFixture } from "../../../spec/financial-fixtures.js";
import { teacherFixture } from "../../../spec/teacher-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
import { confirm, voidReceipt } from "../receipts/receipts.service.js";
import { change, refund } from "../settlements/settlements.service.js";
import { logTime, pay } from "../teachers/teachers.service.js";
describe("Printable and downloadable vouchers", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let finance: Awaited<ReturnType<typeof financialFixture>>;
  let token: string;
  beforeEach(async () => {
    data = await fixture();
    finance = await financialFixture(data.academyId);
    token = await issueCredential(data.accountantId);
  });
  const base = () => `/academies/${data.academyId}`;
  it("renders escaped receipt HTML and retains voided audit details", async () => {
    await db
      .update(students)
      .set({ name: '<script>alert("x")</script>' })
      .where(
        and(
          eq(students.academyId, data.academyId),
          eq(students.id, finance.student.id),
        ),
      );
    const receipt = await confirm(data.academyId, data.managerId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      amount: "100.00",
      method: "cash",
      paidOn: "2026-01-01",
    });
    const result = await request(app)
      .get(`${base()}/receipts/${receipt.id}/document`)
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(result.headers["content-type"]).toContain("text/html");
    expect(result.headers["content-disposition"]).toContain("inline;");
    expect(result.headers["cache-control"]).toBe("no-store");
    expect(result.text).toContain("&lt;script&gt;");
    expect(result.text).not.toContain("<script>");
    expect(result.text).toContain("100.00");
    expect(result.text).toContain(finance.first.id);
    const download = await request(app)
      .get(`${base()}/receipts/${receipt.id}/document`)
      .query({ download: "true" })
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(download.headers["content-disposition"]).toContain("attachment;");
    await voidReceipt(
      data.academyId,
      data.managerId,
      receipt.id,
      "Entry correction",
    );
    const voided = await request(app)
      .get(`${base()}/receipts/${receipt.id}/document`)
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(voided.text).toContain("Entry correction");
    expect(voided.text).toContain("void");
    await request(app)
      .get(`/academies/${data.otherAcademyId}/receipts/${receipt.id}/document`)
      .auth(token, { type: "bearer" })
      .expect(403);
    await request(app)
      .get(`${base()}/receipts/${receipt.id}/document`)
      .expect(401);
  });
  it("provides refund and teacher payment vouchers with exact amounts and scope checks", async () => {
    await confirm(data.academyId, data.managerId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      amount: "1000.00",
      method: "bank",
      paidOn: "2026-01-01",
    });
    await change(data.academyId, data.managerId, finance.first.id, "withdraw", {
      requestId: randomUUID(),
      effectiveOn: "2026-01-06",
      reason: "Withdraw",
    });
    const refunded = await refund(data.academyId, data.managerId, {
      requestId: randomUUID(),
      studentId: finance.student.id,
      enrollmentId: finance.first.id,
      amount: "500.00",
      paidOn: "2026-01-06",
      reason: "Student surplus",
    });
    const refundDocument = await request(app)
      .get(`${base()}/refunds/${refunded.id}/document`)
      .query({ download: "true" })
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(refundDocument.text).toContain("Refund voucher");
    expect(refundDocument.text).toContain("500.00");
    const teacher = await teacherFixture(data.academyId, finance.cohort.id);
    await logTime(data.academyId, data.managerId, {
      requestId: randomUUID(),
      teacherId: teacher.teacher.id,
      assignmentId: teacher.assignment.id,
      taughtOn: "2026-01-02",
      minutes: 60,
    });
    const payment = await pay(data.academyId, data.managerId, {
      requestId: randomUUID(),
      teacherId: teacher.teacher.id,
      amount: "60.00",
      method: "cash",
      paidOn: "2026-01-03",
    });
    const doc = await request(app)
      .get(`${base()}/teacher-payments/${payment.id}/document`)
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(doc.text).toContain("Teacher payment voucher");
    expect(doc.text).toContain("60.00");
    await request(app)
      .get(`/academies/${data.otherAcademyId}/refunds/${refunded.id}/document`)
      .auth(token, { type: "bearer" })
      .expect(403);
    await request(app)
      .get(`${base()}/teacher-payments/${payment.id}/document`)
      .query({ download: "anything" })
      .auth(token, { type: "bearer" })
      .expect(400);
  });
});
