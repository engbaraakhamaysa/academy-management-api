import { Router } from "express";
import { list, get, create, update } from "./cohorts.controller.js";
export const cohortsRoutes = Router({ mergeParams: true });
cohortsRoutes.get("/", list);
cohortsRoutes.get("/:id", get);
cohortsRoutes.post("/", create);
cohortsRoutes.patch("/:id", update);
