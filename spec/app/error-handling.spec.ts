import express from "express";
import request from "supertest";
import { errorHandler } from "../../src/middlewares/error-handler.js";
import { app } from "../../src/app.js";

describe("Shared error handling", () => {
  it("logs diagnostic context for unexpected failures without secrets", async () => {
    const logger = spyOn(console, "error");
    const failureApp = express();
    failureApp.use(express.json());
    failureApp.post("/failure/:id", () => {
      const failure = new TypeError(
        "password-secret token-secret postgresql://connection-secret",
        { cause: { code: "ECONNREFUSED", password: "password-secret" } },
      );
      failure.stack =
        "TypeError: password-secret\n    at login (/workspace/src/modules/auth/auth.repository.ts:8:2)";
      throw failure;
    });
    failureApp.use(errorHandler);
    const response = await request(failureApp)
      .post("/failure/token-secret?password=password-secret")
      .set("Authorization", "Bearer token-secret")
      .send({ password: "password-secret" })
      .expect(500, { error: "Internal server error" });
    expect(logger).toHaveBeenCalledTimes(1);
    const logged = logger.calls.mostRecent().args[1];
    expect(logged).toEqual(
      jasmine.objectContaining({
        requestId: response.headers["x-request-id"]!,
        method: "POST",
        route: "/failure/:id",
        type: "TypeError",
        code: "ECONNREFUSED",
        locations: ["src/modules/auth/auth.repository.ts:8:2"],
      }),
    );
    for (const secret of [
      "password-secret",
      "token-secret",
      "connection-secret",
      "postgresql://",
    ]) {
      expect(JSON.stringify(logger.calls.allArgs())).not.toContain(secret);
      expect(response.text).not.toContain(secret);
    }
  });
  it("preserves malformed and oversized JSON responses without logging bodies", async () => {
    const logger = spyOn(console, "error");
    await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send('{"password":"secret",')
      .expect(400, { error: "Invalid request body" });
    await request(app)
      .post("/auth/login")
      .send({ password: "x".repeat(17000) })
      .expect(413, { error: "Invalid request body" });
    expect(logger).not.toHaveBeenCalled();
  });
});
