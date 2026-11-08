import express from "express";
import request from "supertest";
import { createLoginRateLimiter } from "./login-rate-limit.js";
import { loginController } from "./auth.controller.js";

describe("Login rate limiting", () => {
  it("throttles repeated invalid credentials and leaves health available", async () => {
    const app = express();
    app.use(express.json());
    app.post("/auth/login", createLoginRateLimiter(2), loginController);
    app.get("/health", (_req, res) => {
      res.json({ status: "ok" });
    });
    for (let i = 0; i < 2; i++) {
      await request(app)
        .post("/auth/login")
        .send({ email: "unknown@example.test", password: "wrong" })
        .expect(401);
    }
    const response = await request(app)
      .post("/auth/login")
      .send({ email: "unknown@example.test", password: "wrong" })
      .expect(429);
    expect(response.body).toEqual({ error: "Too many login attempts" });
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    await request(app).get("/health").expect(200, { status: "ok" });
  });
  it("counts malformed login input too", async () => {
    const app = express();
    app.use(express.json());
    app.post("/auth/login", createLoginRateLimiter(1), loginController);
    await request(app).post("/auth/login").send({}).expect(400);
    await request(app).post("/auth/login").send({}).expect(429);
  });
  it("permits attempts again after the window expires", async () => {
    const app = express();
    app.use(express.json());
    app.post("/auth/login", createLoginRateLimiter(1, 100), loginController);
    await request(app).post("/auth/login").send({}).expect(400);
    await request(app).post("/auth/login").send({}).expect(429);
    await new Promise((resolve) => setTimeout(resolve, 150));
    await request(app).post("/auth/login").send({}).expect(400);
  });
});
