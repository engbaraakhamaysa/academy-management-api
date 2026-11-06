import { Router } from "express";
import { list, get, create, update } from "./specialties.controller.js";
export const specialtiesRoutes = Router({ mergeParams: true });
specialtiesRoutes.get("/", list);
specialtiesRoutes.get("/:id", get);
specialtiesRoutes.post("/", create);
specialtiesRoutes.patch("/:id", update);
