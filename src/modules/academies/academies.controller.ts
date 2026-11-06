import type { RequestHandler } from 'express';
import { listMemberships } from './academies.repository.js';
export const selectedAcademy: RequestHandler = (_req, res) => {
  res.json(res.locals.membership);
};
export const memberships: RequestHandler = async (_req, res) => {
  res.json({ memberships: await listMemberships(res.locals.membership.academy.id) });
};
