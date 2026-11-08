import express from "express";
import request from "supertest";
import { selectedAcademy, memberships } from "./academies.controller.js";
import { requireManager, requireMembership } from "./academies.middleware.js";
describe("Protected handlers without context", () => {
  for (const [name, handler] of Object.entries({
    selectedAcademy,
    memberships,
    requireManager,
    requireMembership,
  })) {
    it(`${name} safely rejects missing authentication`, async () => {
      const app = express();
      app.get("/", handler);
      await request(app).get("/").expect(401, { error: "Unauthorized" });
    });
  }
  for (const [name, handler] of Object.entries({
    selectedAcademy,
    memberships,
    requireManager,
  })) {
    it(`${name} safely rejects missing membership`, async () => {
      const app = express();
      app.use((_req, res, next) => {
        res.locals.userId = "verified";
        next();
      });
      app.get("/", handler);
      await request(app).get("/").expect(403, { error: "Forbidden" });
    });
  }
});
