import { Router } from "express";
import * as controller from "./settlements.controller.js";
export const settlementsRoutes = Router({ mergeParams: true });
settlementsRoutes.post(
  "/enrollments/:id/transfer",
  controller.mutate("transfer"),
);
settlementsRoutes.post(
  "/enrollments/:id/withdraw",
  controller.mutate("withdraw"),
);
settlementsRoutes.post("/enrollments/:id/switch", controller.mutate("switch"));
settlementsRoutes.get("/enrollments/:id/history", controller.history);
settlementsRoutes.post("/credit-transfers", controller.credit);
settlementsRoutes.get("/credit-transfers/:id", controller.readCredit);
settlementsRoutes.post(
  "/credit-transfers/:id/reverse",
  controller.reverseCredit,
);
settlementsRoutes.post("/refunds", controller.refund);
settlementsRoutes.get("/refunds/:id", controller.readRefund);
settlementsRoutes.post("/refunds/:id/reverse", controller.reverseRefund);
