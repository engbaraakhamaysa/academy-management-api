import { Router } from "express";
import { document } from "./documents.controller.js";
export const documentsRoutes = Router({ mergeParams: true });
documentsRoutes.get("/receipts/:id/document", document("receipt"));
documentsRoutes.get("/refunds/:id/document", document("refund"));
documentsRoutes.get(
  "/teacher-payments/:id/document",
  document("teacher-payment"),
);
