import { Router } from "express";
import { create, read, list, voidExpense } from "./expenses.controller.js";
export const expensesRoutes = Router({ mergeParams: true });
expensesRoutes.get("/", list);
expensesRoutes.get("/:id", read);
expensesRoutes.post("/", create);
expensesRoutes.post("/:id/void", voidExpense);
