import type { RequestHandler } from "express";
import { verifyCredential } from "./auth-token.js";
export const authenticate: RequestHandler = async (req, res, next) => {
  const header = req.get("authorization");
  const match = header?.match(/^Bearer ([^\s]+)$/i);
  if (!match?.[1]) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    res.locals.userId = await verifyCredential(match[1]);
  } catch {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
};
