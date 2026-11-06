import { academyRoutes } from "./modules/academies/academies.routes.js";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { authRoutes } from "./modules/auth/auth.routes.js";

export const app = express();

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use(express.json({ limit: '16kb' }));
app.use('/auth', authRoutes);
app.use('/academies', academyRoutes);
const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error?.type === 'entity.parse.failed' ? 400 : error?.type === 'entity.too.large' ? 413 : 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request body' });
};
app.use(errors);
