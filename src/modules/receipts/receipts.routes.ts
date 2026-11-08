import { Router } from "express";
import {
  create,
  read,
  list,
  voidConfirmed,
  preview,
} from "./receipts.controller.js";
export const receiptsRoutes = Router({ mergeParams: true });
receiptsRoutes.get("/suggestion", preview);
receiptsRoutes.get("/", list);
receiptsRoutes.get("/:id", read);
receiptsRoutes.post("/", create);
receiptsRoutes.post("/:id/void", voidConfirmed);
