import { Router } from "express";
import { list, get, create, update } from "./students.controller.js";
export const studentsRoutes = Router({ mergeParams: true });
studentsRoutes.get("/", list);
studentsRoutes.get("/:id", get);
studentsRoutes.post("/", create);
studentsRoutes.patch("/:id", update);
