import { Router } from "express";
import { create, list, read } from "./enrollments.controller.js";
export const enrollmentsRoutes = Router({ mergeParams: true });
enrollmentsRoutes.post("/", create);
enrollmentsRoutes.get("/", list);
enrollmentsRoutes.get("/:id", read);
