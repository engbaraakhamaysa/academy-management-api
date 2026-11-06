import { createLoginRateLimiter } from './login-rate-limit.js';
import { Router } from 'express';
import { loginController } from './auth.controller.js';
export const authRoutes = Router();
authRoutes.post('/login', createLoginRateLimiter(), loginController);
