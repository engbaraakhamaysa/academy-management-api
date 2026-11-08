import { Router } from "express";
import { student, outstanding, monthly } from "./reports.controller.js";
export const reportsRoutes = Router({ mergeParams: true });
reportsRoutes.get("/students/:id/statement", student);
reportsRoutes.get("/reports/outstanding", outstanding);
reportsRoutes.get("/reports/monthly", monthly);
