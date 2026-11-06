import request from "supertest";
import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { cohorts } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { financialFixture } from "../../../spec/financial-fixtures.js";
import { academicFixture } from "../../../spec/academic-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
import { balances, get } from "../enrollments/enrollments.repository.js";
import { proratedFee } from "./proration.js";

describe("Withdrawal proration", () => {
  const segment = {
    price: "1000.00",
    startsOn: "2026-01-01",
    endsOn: "2026-01-11",
    enteredOn: "2026-01-01",
    exitedOn: null,
  };
  it("charges zero before start and includes the start but excludes the exit date", () => {
    expect(proratedFee([segment], "2025-12-31", "1000.00")).toBe("0.00");
    expect(proratedFee([segment], "2026-01-01", "1000.00")).toBe("0.00");
    expect(proratedFee([segment], "2026-01-02", "1000.00")).toBe("100.00");
    expect(proratedFee([segment], "2026-02-01", "1000.00")).toBe("1000.00");
  });
  it("sums price snapshots by segment and caps at the latest fee", () => {
    const segments = [
      { ...segment, exitedOn: "2026-01-05" },
      { ...segment, price: "600.00", enteredOn: "2026-01-05" },
    ];
    expect(proratedFee(segments, "2026-01-07", "600.00")).toBe("520.00");
    expect(proratedFee(segments, "2026-01-11", "600.00")).toBe("600.00");
  });
  it("rounds fractional cents half up per segment", () => {
    expect(
      proratedFee(
        [{ ...segment, price: "0.01", endsOn: "2026-01-03" }],
        "2026-01-02",
        "0.01",
      ),
    ).toBe("0.01");
  });
});
describe("Transfers, withdrawals, credit and refunds", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let finance: Awaited<ReturnType<typeof financialFixture>>;
  let manager: string;
  let accountant: string;
  let cheaperId: string;
  beforeEach(async () => {
    data = await fixture();
    finance = await financialFixture(data.academyId);
    manager = await issueCredential(data.managerId);
    accountant = await issueCredential(data.accountantId);
    const [cheaper] = await db
      .insert(cohorts)
      .values({
        academyId: data.academyId,
        courseId: finance.course.id,
        name: "Cheaper",
        price: "600.00",
        startsOn: "2026-01-01",
        endsOn: "2026-01-11",
        trainingType: "intensive",
      })
      .returning();
    cheaperId = cheaper!.id;
  });
  const base = () => `/academies/${data.academyId}`;
  const change = (effectiveOn = "2026-01-05") => ({
    requestId: randomUUID(),
    effectiveOn,
    reason: "Student request",
  });
  const payment = async () => {
    const result = await request(app)
      .post(`${base()}/receipts`)
      .auth(manager, { type: "bearer" })
      .send({
        requestId: randomUUID(),
        studentId: finance.student.id,
        amount: "1000.00",
        method: "cash",
        paidOn: "2026-01-01",
      })
      .expect(201);
    return result.body;
  };
  const cheaper = async () =>
    request(app)
      .post(`${base()}/enrollments/${finance.first.id}/transfer`)
      .auth(accountant, { type: "bearer" })
      .send({ ...change(), cohortId: cheaperId })
      .expect(200);
  const creditBody = (amount = "400.00") => ({
    requestId: randomUUID(),
    studentId: finance.student.id,
    fromEnrollmentId: finance.first.id,
    toEnrollmentId: finance.second.id,
    amount,
  });
  const refundBody = (amount = "400.00") => ({
    requestId: randomUUID(),
    studentId: finance.student.id,
    enrollmentId: finance.first.id,
    amount,
    paidOn: "2026-01-07",
    reason: "Cash returned",
  });
  it("keeps enrollment identity, records transfer history and student surplus", async () => {
    await payment();
    const result = await cheaper();
    expect(result.body.enrollment.id).toBe(finance.first.id);
    expect(result.body.enrollment.fee).toBe("600.00");
    const history = await request(app)
      .get(`${base()}/enrollments/${finance.first.id}/history`)
      .auth(accountant, { type: "bearer" })
      .expect(200);
    expect(history.body.segments.length).toBe(2);
    expect(history.body.events[0].feeBefore).toBe("1000.00");
    expect(history.body.events[0].feeAfter).toBe("600.00");
    expect(
      (await balances(data.academyId, finance.student.id))[0]!.credit,
    ).toBe("400.00");
    const withdrawal = await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/withdraw`)
      .auth(accountant, { type: "bearer" })
      .send(change("2026-01-07"))
      .expect(200);
    expect(withdrawal.body.enrollment.fee).toBe("520.00");
    expect(withdrawal.body.enrollment.status).toBe("withdrawn");
  });
  it("settles withdrawals before start at zero and rejects repeat settlement", async () => {
    const result = await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/withdraw`)
      .auth(manager, { type: "bearer" })
      .send(change("2025-12-01"))
      .expect(200);
    expect(result.body.enrollment.fee).toBe("0.00");
    await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/withdraw`)
      .auth(manager, { type: "bearer" })
      .send(change())
      .expect(409);
  });
  it("settles a course switch and creates a new enrollment atomically", async () => {
    const third = await academicFixture(data.academyId);
    const input = { ...change(), cohortId: third.cohort.id };
    const result = await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/switch`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(200);
    expect(result.body.enrollment.status).toBe("switched");
    expect(result.body.enrollment.fee).toBe("400.00");
    const created = await get(
      data.academyId,
      result.body.event.newEnrollmentId,
    );
    expect(created.studentId).toBe(finance.student.id);
    expect(created.fee).toBe("1000.00");
    const retry = await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/switch`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(200);
    expect(retry.body.event.id).toBe(result.body.event.id);
  });
  it("rolls back old settlement when the new enrollment cannot be created", async () => {
    await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/switch`)
      .auth(accountant, { type: "bearer" })
      .send({ ...change(), cohortId: finance.secondCohort.id })
      .expect(409);
    expect((await get(data.academyId, finance.first.id)).status).toBe("active");
    expect((await get(data.academyId, finance.first.id)).fee).toBe("1000.00");
  });
  it("blocks receipt voids until dependent credit and cash refunds are reversed", async () => {
    const receipt = await payment();
    await cheaper();
    const credit = await request(app)
      .post(`${base()}/credit-transfers`)
      .auth(accountant, { type: "bearer" })
      .send(creditBody("200.00"))
      .expect(201);
    const refund = await request(app)
      .post(`${base()}/refunds`)
      .auth(accountant, { type: "bearer" })
      .send(refundBody("200.00"))
      .expect(201);
    await request(app)
      .post(`${base()}/receipts/${receipt.id}/void`)
      .auth(manager, { type: "bearer" })
      .send({ reason: "Correction" })
      .expect(409);
    await request(app)
      .post(`${base()}/credit-transfers/${credit.body.id}/reverse`)
      .auth(manager, { type: "bearer" })
      .send({ reason: "Undo allocation" })
      .expect(200);
    await request(app)
      .post(`${base()}/receipts/${receipt.id}/void`)
      .auth(manager, { type: "bearer" })
      .send({ reason: "Correction" })
      .expect(409);
    await request(app)
      .post(`${base()}/refunds/${refund.body.id}/reverse`)
      .auth(manager, { type: "bearer" })
      .send({ reason: "Cash returned to academy", returnedOn: "2026-01-08" })
      .expect(200);
    await request(app)
      .post(`${base()}/receipts/${receipt.id}/void`)
      .auth(manager, { type: "bearer" })
      .send({ reason: "Correction" })
      .expect(200);
    const rows = await balances(data.academyId, finance.student.id);
    expect(rows[0]!.applied).toBe("0.00");
    expect(rows[1]!.applied).toBe("0.00");
  });
  it("serializes concurrent credit transfers against cash refunds to prevent double spend", async () => {
    await payment();
    await cheaper();
    const results = await Promise.all([
      request(app)
        .post(`${base()}/credit-transfers`)
        .auth(manager, { type: "bearer" })
        .send(creditBody()),
      request(app)
        .post(`${base()}/refunds`)
        .auth(accountant, { type: "bearer" })
        .send(refundBody()),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      (await balances(data.academyId, finance.student.id))[0]!.credit,
    ).toBe("0.00");
  });
  it("deduplicates refund and credit retries and rejects excess amounts", async () => {
    await payment();
    await cheaper();
    const input = creditBody("100.00");
    const first = await request(app)
      .post(`${base()}/credit-transfers`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(201);
    const retry = await request(app)
      .post(`${base()}/credit-transfers`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(201);
    expect(retry.body.id).toBe(first.body.id);
    const refund = refundBody("300.00");
    const a = await request(app)
      .post(`${base()}/refunds`)
      .auth(manager, { type: "bearer" })
      .send(refund)
      .expect(201);
    const b = await request(app)
      .post(`${base()}/refunds`)
      .auth(manager, { type: "bearer" })
      .send(refund)
      .expect(201);
    expect(a.body.id).toBe(b.body.id);
    await request(app)
      .post(`${base()}/refunds`)
      .auth(manager, { type: "bearer" })
      .send(refundBody("0.01"))
      .expect(409);
  });
  it("rejects invalid input and cross-student or cross-academy relationships", async () => {
    const other = await financialFixture(data.otherAcademyId);
    await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/transfer`)
      .auth(manager, { type: "bearer" })
      .send({ ...change(), cohortId: other.cohort.id })
      .expect(404);
    await request(app)
      .post(`${base()}/enrollments/${finance.first.id}/withdraw`)
      .auth(manager, { type: "bearer" })
      .send({ ...change(), reason: "" })
      .expect(400);
    await request(app).post(`${base()}/refunds`).send(refundBody()).expect(401);
    await request(app)
      .post(`/academies/${data.otherAcademyId}/refunds`)
      .auth(manager, { type: "bearer" })
      .send(refundBody())
      .expect(403);
    await payment();
    await cheaper();
    await request(app)
      .post(`${base()}/credit-transfers`)
      .auth(manager, { type: "bearer" })
      .send({ ...creditBody(), toEnrollmentId: other.first.id })
      .expect(404);
    await request(app)
      .post(`${base()}/refunds`)
      .auth(manager, { type: "bearer" })
      .send({ ...refundBody(), enrollmentId: other.first.id })
      .expect(404);
    await request(app)
      .get(
        `/academies/${data.otherAcademyId}/enrollments/${finance.first.id}/history`,
      )
      .auth(manager, { type: "bearer" })
      .expect(403);
  });
  it("serializes a receipt void against a refund without negative balances", async () => {
    const receipt = await payment();
    await cheaper();
    const results = await Promise.all([
      request(app)
        .post(`${base()}/receipts/${receipt.id}/void`)
        .auth(manager, { type: "bearer" })
        .send({ reason: "Correction" }),
      request(app)
        .post(`${base()}/refunds`)
        .auth(accountant, { type: "bearer" })
        .send(refundBody()),
    ]);
    expect(results.filter((r) => r.status === 409).length).toBe(1);
    expect(results.filter((r) => [200, 201].includes(r.status)).length).toBe(1);
    const rows = await balances(data.academyId, finance.student.id);
    expect(rows.every((r) => !r.applied.startsWith("-"))).toBeTrue();
  });
});
