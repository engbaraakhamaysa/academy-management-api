import { Router } from "express";
import * as controller from "./teachers.controller.js";
export const teachersRoutes = Router({ mergeParams: true });
teachersRoutes.get("/teachers", controller.list);
teachersRoutes.post("/teachers", controller.create);
teachersRoutes.get("/teachers/:id", controller.get);
teachersRoutes.patch("/teachers/:id", controller.update);
teachersRoutes.get("/teachers/:id/statement", controller.statement);
teachersRoutes.get("/cohort-teachers", controller.assignments);
teachersRoutes.post("/cohort-teachers", controller.assign);
teachersRoutes.post("/teaching-time", controller.time);
teachersRoutes.post("/teaching-time/:id/void", controller.voidEntry("time"));
teachersRoutes.post("/teacher-payments", controller.pay);
teachersRoutes.get("/teacher-payments/:id", controller.readPayment);
teachersRoutes.post(
  "/teacher-payments/:id/void",
  controller.voidEntry("payment"),
);
