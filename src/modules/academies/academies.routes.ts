import { staffRoutes } from "../staff/staff.routes.js";
import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { requireMembership, requireManager } from "./academies.middleware.js";
import { memberships, selectedAcademy } from "./academies.controller.js";
export const academyRoutes = Router();
academyRoutes.use(authenticate);
academyRoutes.get("/:academyId", requireMembership, selectedAcademy);
academyRoutes.get(
  "/:academyId/memberships",
  requireMembership,
  requireManager,
  memberships,
);

academyRoutes.use("/:academyId", requireMembership, staffRoutes);
