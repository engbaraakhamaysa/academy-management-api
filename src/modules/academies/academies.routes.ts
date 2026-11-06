import { documentsRoutes } from "../documents/documents.routes.js";
import { reportsRoutes } from "../reports/reports.routes.js";
import { teachersRoutes } from "../teachers/teachers.routes.js";
import { expensesRoutes } from "../expenses/expenses.routes.js";
import { settlementsRoutes } from "../settlements/settlements.routes.js";
import { receiptsRoutes } from "../receipts/receipts.routes.js";
import { enrollmentsRoutes } from "../enrollments/enrollments.routes.js";
import { cohortsRoutes } from "../cohorts/cohorts.routes.js";
import { coursesRoutes } from "../courses/courses.routes.js";
import { specialtiesRoutes } from "../specialties/specialties.routes.js";
import { studentsRoutes } from "../students/students.routes.js";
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

academyRoutes.use("/:academyId/students", requireMembership, studentsRoutes);

academyRoutes.use(
  "/:academyId/specialties",
  requireMembership,
  specialtiesRoutes,
);

academyRoutes.use("/:academyId/courses", requireMembership, coursesRoutes);

academyRoutes.use("/:academyId/cohorts", requireMembership, cohortsRoutes);

academyRoutes.use(
  "/:academyId/enrollments",
  requireMembership,
  enrollmentsRoutes,
);

academyRoutes.use("/:academyId/receipts", requireMembership, receiptsRoutes);

academyRoutes.use("/:academyId", requireMembership, settlementsRoutes);

academyRoutes.use("/:academyId", requireMembership, teachersRoutes);
academyRoutes.use("/:academyId/expenses", requireMembership, expensesRoutes);

academyRoutes.use("/:academyId", requireMembership, reportsRoutes);

academyRoutes.use("/:academyId", requireMembership, documentsRoutes);
