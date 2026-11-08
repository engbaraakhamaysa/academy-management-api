import type { RequestHandler } from "express";
import { listMemberships } from "./academies.repository.js";
export const selectedAcademy: RequestHandler = (_req, res) => {
  if (!res.locals.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!res.locals.membership) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  res.json(res.locals.membership);
};
export const memberships: RequestHandler = async (_req, res) => {
  if (!res.locals.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (res.locals.membership?.role !== "manager") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  res.json({
    memberships: await listMemberships(res.locals.membership.academy.id),
  });
};
