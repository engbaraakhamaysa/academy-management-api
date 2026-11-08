import { Router } from "express";
import { create, attach, remove } from "./staff.controller.js";
import { requireManager } from "../academies/academies.middleware.js";
export const staffRoutes = Router({ mergeParams: true });
staffRoutes.post("/accountants", requireManager, create);
staffRoutes.post("/accountant-memberships", requireManager, attach);
staffRoutes.delete("/accountants/:userId", requireManager, remove);
