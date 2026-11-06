import type { Request, Response } from 'express';
import { z } from 'zod';
import { login } from './auth.service.js';
const input = z.object({ email: z.email().max(254).transform(value => value.toLowerCase()), password: z.string().min(1).max(1024) }).strict();
export async function loginController(req: Request, res: Response) {
  const parsed = input.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid login input' }); return; }
  const result = await login(parsed.data.email, parsed.data.password);
  res.set('Cache-Control', 'no-store');
  if (!result) { res.status(401).json({ error: 'Invalid credentials' }); return; }
  res.json(result);
}
