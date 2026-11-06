import type { RequestHandler } from "express";
import { academyIdSchema } from "./academies.validator.js";
import { findMembership } from "./academies.repository.js";
export const requireMembership: RequestHandler = async (req, res, next) => {
  if (!res.locals.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const id = academyIdSchema.safeParse(req.params.academyId);
  if (!id.success) {
    res.status(400).json({ error: "Invalid academy ID" });
    return;
  }
  const membership = await findMembership(id.data, res.locals.userId);
  if (!membership) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  res.locals.membership = membership;
  next();
};
export const requireManager: RequestHandler = (_req, res, next) => {
  if (!res.locals.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (res.locals.membership?.role !== "manager") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
};
