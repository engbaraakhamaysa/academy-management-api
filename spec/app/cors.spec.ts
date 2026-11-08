import express from "express";
import request from "supertest";
import { frontendCors } from "../../src/middlewares/cors.js";
describe("Frontend CORS", () => {
  it("allows only the configured origin and supports authenticated preflight", async () => {
    const app = express();
    app.use(frontendCors("http://localhost:5173"));
    app.get("/health", (_req, res) => {
      res.json({ status: "ok" });
    });
    const allowed = await request(app)
      .options("/academies/example/students")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type")
      .expect(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
    expect(allowed.headers["access-control-allow-headers"]).toContain(
      "Authorization",
    );
    const denied = await request(app)
      .get("/health")
      .set("Origin", "https://untrusted.example")
      .expect(200);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });
  it("rejects unsafe origin configurations", () => {
    for (const origin of ["*", "https://example.test/path", "null"])
      expect(() => frontendCors(origin)).toThrowError();
  });
});
