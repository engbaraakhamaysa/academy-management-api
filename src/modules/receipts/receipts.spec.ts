import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { fixture } from "../../../spec/fixtures.js";
import { financialFixture } from "../../../spec/financial-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
import { balances } from "../enrollments/enrollments.repository.js";
describe("Receipt confirmation and voiding", () => {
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
  const path = () => `/academies/${data.academyId}/receipts`;
  const body = (amount = "100.00") => ({
    requestId: randomUUID(),
    studentId: finance.student.id,
    amount,
    method: "cash",
    paidOn: "2026-03-01",
  });
  for (const role of ["manager", "accountant"])
    it(`lets ${role} confirm and void a partial payment with an audit trail`, async () => {
      const token = role === "manager" ? manager : accountant;
      const result = await request(app)
        .post(path())
        .auth(token, { type: "bearer" })
        .send(body())
        .expect(201);
      expect(result.body.allocations).toEqual([
        { enrollmentId: finance.first.id, amount: "100.00" },
      ]);
      await request(app)
        .post(`${path()}/${result.body.id}/void`)
        .auth(token, { type: "bearer" })
        .send({ reason: "" })
        .expect(400);
      const voided = await request(app)
        .post(`${path()}/${result.body.id}/void`)
        .auth(token, { type: "bearer" })
        .send({ reason: "Entry error" })
        .expect(200);
      expect(voided.body.voidedBy).toBe(
        role === "manager" ? data.managerId : data.accountantId,
      );
      expect(voided.body.voidedAt).toBeTruthy();
      expect(
        (await balances(data.academyId, finance.student.id))[0]!.outstanding,
      ).toBe("1000.00");
    });
  it("suggests oldest first and allows adjusted allocation across enrollments", async () => {
    const preview = await request(app)
      .get(`${path()}/suggestion`)
      .query({ studentId: finance.student.id, amount: "1100.00" })
      .auth(accountant, { type: "bearer" })
      .expect(200);
    expect(preview.body.allocations).toEqual([
      { enrollmentId: finance.first.id, amount: "1000.00" },
      { enrollmentId: finance.second.id, amount: "100.00" },
    ]);
    const result = await request(app)
      .post(path())
      .auth(accountant, { type: "bearer" })
      .send({
        ...body("1100.00"),
        allocations: [
          { enrollmentId: finance.first.id, amount: "600.00" },
          { enrollmentId: finance.second.id, amount: "500.00" },
        ],
      })
      .expect(201);
    expect(result.body.allocations.length).toBe(2);
    await request(app)
      .post(path())
      .auth(accountant, { type: "bearer" })
      .send(body("400.00"))
      .expect(201);
    await request(app)
      .post(path())
      .auth(accountant, { type: "bearer" })
      .send(body("0.01"))
      .expect(409);
  });
  it("rejects overpayment and invalid allocations without partial records", async () => {
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send(body("1500.01"))
      .expect(409);
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send({
        ...body(),
        allocations: [{ enrollmentId: finance.first.id, amount: "99.00" }],
      })
      .expect(400);
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send({
        ...body(),
        allocations: [
          { enrollmentId: finance.first.id, amount: "50.00" },
          { enrollmentId: finance.first.id, amount: "50.00" },
        ],
      })
      .expect(400);
    const list = await request(app)
      .get(path())
      .auth(manager, { type: "bearer" })
      .expect(200);
    expect(list.body.items).toEqual([]);
  });
  it("serializes concurrent payments so only one can consume the final balance", async () => {
    const results = await Promise.all([
      request(app)
        .post(path())
        .auth(manager, { type: "bearer" })
        .send(body("1500.00")),
      request(app)
        .post(path())
        .auth(accountant, { type: "bearer" })
        .send(body("1500.00")),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      (await balances(data.academyId, finance.student.id)).every(
        (row) => row.outstanding === "0.00",
      ),
    ).toBeTrue();
  });
  it("deduplicates concurrent retries and rejects reuse with different data", async () => {
    const input = body();
    const results = await Promise.all([
      request(app).post(path()).auth(manager, { type: "bearer" }).send(input),
      request(app).post(path()).auth(manager, { type: "bearer" }).send(input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0]!.body.id).toBe(results[1]!.body.id);
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send({ ...input, amount: "200.00" })
      .expect(409);
  });
  it("denies missing authentication and cross-academy receipt reads and writes", async () => {
    const other = await financialFixture(data.otherAcademyId);
    await request(app).post(path()).send(body()).expect(401);
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send({ ...body(), studentId: other.student.id })
      .expect(404);
    await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send({
        ...body(),
        allocations: [{ enrollmentId: other.first.id, amount: "100.00" }],
      })
      .expect(404);
    await request(app)
      .get(`/academies/${data.otherAcademyId}/receipts`)
      .auth(manager, { type: "bearer" })
      .expect(403);
    const result = await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send(body())
      .expect(201);
    await request(app)
      .get(`/academies/${data.otherAcademyId}/receipts/${result.body.id}`)
      .auth(manager, { type: "bearer" })
      .expect(403);
  });
});
