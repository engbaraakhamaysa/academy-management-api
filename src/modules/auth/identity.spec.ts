import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { academyMemberships } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { issueCredential } from "./auth-token.js";
describe("Authenticated academy discovery", () => {
  it("returns only the authenticated identity and its database memberships", async () => {
    const data = await fixture();
    await db
      .insert(academyMemberships)
      .values({
        academyId: data.otherAcademyId,
        userId: data.managerId,
        role: "accountant",
      });
    const result = await request(app)
      .get("/auth/me")
      .auth(await issueCredential(data.managerId), { type: "bearer" })
      .expect(200);
    expect(result.body.user).toEqual({
      id: data.managerId,
      email: data.managerEmail,
    });
    expect(result.body.memberships.length).toBe(2);
    expect(
      result.body.memberships.map((m: { role: string }) => m.role).sort(),
    ).toEqual(["accountant", "manager"]);
    expect(result.text).not.toContain("passwordHash");
    expect(result.headers["cache-control"]).toBe("no-store");
  });
  it("requires authentication and rejects deleted identities", async () => {
    await request(app).get("/auth/me").expect(401);
    await request(app)
      .get("/auth/me")
      .auth(await issueCredential(randomUUID()), { type: "bearer" })
      .expect(401);
  });
});
