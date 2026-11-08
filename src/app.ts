import { frontendCors } from "./middlewares/cors.js";
import { academyRoutes } from "./modules/academies/academies.routes.js";
import express from "express";
import { errorHandler } from "./middlewares/error-handler.js";
import { authRoutes } from "./modules/auth/auth.routes.js";

export const app = express();
app.use(frontendCors());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use(express.json({ limit: "16kb" }));
app.use("/auth", authRoutes);
app.use("/academies", academyRoutes);
app.use(errorHandler);
