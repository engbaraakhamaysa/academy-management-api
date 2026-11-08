import request from "supertest";
import { app } from "../../app.js";
import { fixture } from "../../../spec/fixtures.js";
import { verifyCredential } from "./auth-token.js";
describe("POST /auth/login", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  beforeEach(async () => {
    data = await fixture();
  });
  for (const role of ["manager", "accountant"] as const) {
    it(`logs in a ${role} with an expiring credential`, async () => {
      const response = await request(app)
        .post("/auth/login")
        .send({
          email: data[`${role}Email`].toUpperCase(),
          password: data.password,
        })
        .expect(200);
      expect(Object.keys(response.body).sort()).toEqual([
        "accessToken",
        "expiresIn",
        "tokenType",
      ]);
      expect(response.body.expiresIn).toBe(3600);
      expect(await verifyCredential(response.body.accessToken)).toBe(
        data[`${role}Id`],
      );
      expect(response.headers["cache-control"]).toBe("no-store");
    });
  }
  it("uses the same generic 401 for an unknown email and wrong password", async () => {
    const a = await request(app)
      .post("/auth/login")
      .send({ email: data.managerEmail, password: "wrong" })
      .expect(401);
    const b = await request(app)
      .post("/auth/login")
      .send({ email: "missing@example.test", password: "wrong" })
      .expect(401);
    expect(a.body).toEqual({ error: "Invalid credentials" });
    expect(b.body).toEqual(a.body);
  });
  it("rejects invalid and oversized inputs", async () => {
    for (const body of [
      {},
      { email: "bad", password: "x" },
      { email: data.managerEmail, password: "" },
      { email: data.managerEmail, password: "x".repeat(1025) },
    ]) {
      await request(app).post("/auth/login").send(body).expect(400);
    }
  });
});
