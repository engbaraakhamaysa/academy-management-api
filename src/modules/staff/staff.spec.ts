import request from "supertest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { users } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
describe("Accountant management", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let manager: string;
  let accountant: string;
  beforeEach(async () => {
    data = await fixture();
    manager = await issueCredential(data.managerId);
    accountant = await issueCredential(data.accountantId);
  });
  it("lets managers create and remove accountants without exposing password hashes", async () => {
    const email = `${randomUUID()}@example.test`;
    let userId: string | undefined;
    try {
      const result = await request(app)
        .post(`/academies/${data.academyId}/accountants`)
        .auth(manager, { type: "bearer" })
        .send({ email, password: randomUUID() })
        .expect(201);
      userId = result.body.userId;
      expect(Object.keys(result.body).sort()).toEqual([
        "email",
        "role",
        "userId",
      ]);
      const token = await issueCredential(userId!);
      await request(app)
        .get(`/academies/${data.academyId}`)
        .auth(token, { type: "bearer" })
        .expect(200);
      await request(app)
        .delete(`/academies/${data.academyId}/accountants/${userId}`)
        .auth(manager, { type: "bearer" })
        .expect(204);
      await request(app)
        .get(`/academies/${data.academyId}`)
        .auth(token, { type: "bearer" })
        .expect(403);
    } finally {
      if (userId) await db.delete(users).where(eq(users.id, userId));
    }
  });
  it("denies accountants, unauthenticated and cross-academy staff writes", async () => {
    const body = { email: "new@example.test", password: randomUUID() };
    await request(app)
      .post(`/academies/${data.academyId}/accountants`)
      .send(body)
      .expect(401);
    await request(app)
      .post(`/academies/${data.academyId}/accountants`)
      .auth(accountant, { type: "bearer" })
      .send(body)
      .expect(403);
    await request(app)
      .post(`/academies/${data.otherAcademyId}/accountants`)
      .auth(manager, { type: "bearer" })
      .send(body)
      .expect(403);
  });
  it("validates input, refuses duplicate accounts and cannot remove a manager", async () => {
    const path = `/academies/${data.academyId}`;
    await request(app)
      .post(`${path}/accountants`)
      .auth(manager, { type: "bearer" })
      .send({ email: "bad", password: "short" })
      .expect(400);
    await request(app)
      .post(`${path}/accountants`)
      .auth(manager, { type: "bearer" })
      .send({ email: data.accountantEmail, password: randomUUID() })
      .expect(409);
    await request(app)
      .delete(`${path}/accountants/${data.managerId}`)
      .auth(manager, { type: "bearer" })
      .expect(404);
    await request(app)
      .delete(`${path}/accountants/${data.accountantId}`)
      .auth(manager, { type: "bearer" })
      .expect(204);
    await request(app)
      .post(`${path}/accountant-memberships`)
      .auth(manager, { type: "bearer" })
      .send({ email: data.accountantEmail })
      .expect(201);
  });
});
