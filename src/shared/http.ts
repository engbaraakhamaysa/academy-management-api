import type { Response } from "express";
import type { z } from "zod";
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function parse<T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, "Invalid input");
  return result.data;
}
export function context(res: Response) {
  if (!res.locals.userId) throw new HttpError(401, "Unauthorized");
  if (!res.locals.membership) throw new HttpError(403, "Forbidden");
  return {
    academyId: res.locals.membership.academy.id,
    userId: res.locals.userId,
    role: res.locals.membership.role,
  };
}
