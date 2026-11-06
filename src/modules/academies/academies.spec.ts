import request from "supertest";
import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { academyMemberships } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { authKey, issueCredential } from "../auth/auth-token.js";
describe("Academy authorization", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let manager: string;
  let accountant: string;
  beforeEach(async () => {
    data = await fixture();
    async function login(email: string) {
      const response = await request(app)
        .post("/auth/login")
        .send({ email, password: data.password })
        .expect(200);
      return response.body.accessToken as string;
    }
    manager = await login(data.managerEmail);
    accountant = await login(data.accountantEmail);
  });
  const paths = () => [
    `/academies/${data.academyId}`,
    `/academies/${data.academyId}/memberships`,
  ];
  it("requires authentication on both endpoints", async () => {
    for (const path of paths()) {
      await request(app).get(path).expect(401);
      await request(app)
        .get(path)
        .set("Authorization", "Bearer invalid")
        .expect(401);
    }
  });
  it("rejects expired and tampered credentials", async () => {
    const expired = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(data.managerId)
      .setIssuer("academy-api")
      .setAudience("academy-api")
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) - 1)
      .sign(authKey());
    for (const token of [expired, manager + "tampered"]) {
      for (const path of paths())
        await request(app)
          .get(path)
          .auth(token, { type: "bearer" })
          .expect(401);
    }
  });
  for (const role of ["manager", "accountant"] as const) {
    it(`returns the selected academy and database role for ${role}`, async () => {
      const result = await request(app)
        .get(`/academies/${data.academyId}`)
        .auth(role === "manager" ? manager : accountant, { type: "bearer" })
        .expect(200);
      expect(result.body).toEqual({
        academy: { id: data.academyId, name: "First" },
        role,
      });
    });
    it(`denies ${role} access to another academy on both endpoints`, async () => {
      for (const suffix of ["", "/memberships"])
        await request(app)
          .get(`/academies/${data.otherAcademyId}${suffix}`)
          .auth(role === "manager" ? manager : accountant, { type: "bearer" })
          .expect(403);
    });
  }
  it("denies an accountant the manager endpoint, ignoring claimed identity and role", async () => {
    await request(app)
      .get(paths()[1]!)
      .query({ userId: data.managerId, role: "manager" })
      .auth(accountant, { type: "bearer" })
      .expect(403);
  });
  it("lets a manager list only memberships for the selected academy", async () => {
    const response = await request(app)
      .get(paths()[1]!)
      .auth(manager, { type: "bearer" })
      .expect(200);
    expect(response.body.memberships.length).toBe(2);
    expect(
      response.body.memberships.map((m: { userId: string }) => m.userId).sort(),
    ).toEqual([data.managerId, data.accountantId].sort());
    for (const member of response.body.memberships)
      expect(Object.keys(member).sort()).toEqual(["email", "role", "userId"]);
  });
  it("denies a verified identity with no membership", async () => {
    await request(app)
      .get(paths()[0]!)
      .auth(await issueCredential(randomUUID()), { type: "bearer" })
      .expect(403);
  });
  it("loads role and membership from the database on every request", async () => {
    const scope = and(
      eq(academyMemberships.academyId, data.academyId),
      eq(academyMemberships.userId, data.managerId),
    );
    await db
      .update(academyMemberships)
      .set({ role: "accountant" })
      .where(scope);
    await request(app)
      .get(paths()[1]!)
      .auth(manager, { type: "bearer" })
      .expect(403);
    await db.delete(academyMemberships).where(scope);
    await request(app)
      .get(paths()[0]!)
      .auth(manager, { type: "bearer" })
      .expect(403);
  });
});
