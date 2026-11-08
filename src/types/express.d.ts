import type { findMembership } from "../modules/academies/academies.repository.js";

declare global {
  namespace Express {
    interface Locals {
      userId?: string;
      membership?: NonNullable<Awaited<ReturnType<typeof findMembership>>>;
    }
  }
}
