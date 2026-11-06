import { Router } from "express";
import { list, get, create, update } from "./courses.controller.js";
export const coursesRoutes = Router({ mergeParams: true });
coursesRoutes.get("/", list);
coursesRoutes.get("/:id", get);
coursesRoutes.post("/", create);
coursesRoutes.patch("/:id", update);
