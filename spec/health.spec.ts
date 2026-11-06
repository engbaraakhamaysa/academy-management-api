import request from "supertest";
import { app } from "../src/app.js";

describe("GET /health", () => {
  it("returns 200 with status ok", async () => {
    await request(app).get("/health").expect(200, { status: "ok" });
  });
});
