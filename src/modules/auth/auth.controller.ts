import { findIdentity } from "./auth.repository.js";
import type { Request, Response } from "express";
import { loginSchema } from "./auth.validator.js";
import { login } from "./auth.service.js";
export async function loginController(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid login input" });
    return;
  }
  const result = await login(parsed.data.email, parsed.data.password);
  res.set("Cache-Control", "no-store");
  if (!result) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  res.json(result);
}

export async function identityController(_req: Request, res: Response) {
  if (!res.locals.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const identity = await findIdentity(res.locals.userId);
  if (!identity) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.set("Cache-Control", "no-store").json(identity);
}
