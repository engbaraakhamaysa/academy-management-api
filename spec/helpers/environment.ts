import "dotenv/config";
import { randomBytes } from "node:crypto";
process.env.NODE_ENV = "test";
process.env.AUTH_SECRET = randomBytes(32).toString("hex");
