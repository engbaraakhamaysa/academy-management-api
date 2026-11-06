import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { fixture } from "../../../spec/fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
describe("Operating expenses", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let token: string;
  beforeEach(async () => {
    data = await fixture();
    token = await issueCredential(data.accountantId);
  });
  const path = () => `/academies/${data.academyId}/expenses`;
  const body = () => ({
    requestId: randomUUID(),
    amount: "125.50",
    paidOn: "2026-01-03",
    method: "cash",
    category: "Rent",
    description: "Office rent",
  });
  it("records and voids an expense with audit fields and retry protection", async () => {
    const input = body();
    const first = await request(app)
      .post(path())
      .auth(token, { type: "bearer" })
      .send(input)
      .expect(201);
    expect(first.body.createdBy).toBe(data.accountantId);
    const retry = await request(app)
      .post(path())
      .auth(token, { type: "bearer" })
      .send(input)
      .expect(201);
    expect(retry.body.id).toBe(first.body.id);
    const list = await request(app)
      .get(path())
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(list.body.items.length).toBe(1);
    await request(app)
      .post(`${path()}/${first.body.id}/void`)
      .auth(token, { type: "bearer" })
      .send({ reason: "Duplicate bill" })
      .expect(200);
    await request(app)
      .post(`${path()}/${first.body.id}/void`)
      .auth(token, { type: "bearer" })
      .send({ reason: "Duplicate bill" })
      .expect(409);
  });
  it("validates input and rejects cross-academy access", async () => {
    await request(app).post(path()).send(body()).expect(401);
    await request(app)
      .post(path())
      .auth(token, { type: "bearer" })
      .send({ ...body(), amount: "-1.00" })
      .expect(400);
    await request(app)
      .post(`/academies/${data.otherAcademyId}/expenses`)
      .auth(token, { type: "bearer" })
      .send(body())
      .expect(403);
    const manager = await issueCredential(data.managerId);
    const row = await request(app)
      .post(path())
      .auth(manager, { type: "bearer" })
      .send(body())
      .expect(201);
    await request(app)
      .get(`/academies/${data.otherAcademyId}/expenses/${row.body.id}`)
      .auth(manager, { type: "bearer" })
      .expect(403);
  });
});
