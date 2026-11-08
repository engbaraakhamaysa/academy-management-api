import { authenticate } from "./auth.middleware.js";
import { createLoginRateLimiter } from "./login-rate-limit.js";
import { Router } from "express";
import { loginController, identityController } from "./auth.controller.js";
export const authRoutes = Router();
authRoutes.post("/login", createLoginRateLimiter(), loginController);

authRoutes.get("/me", authenticate, identityController);
