import { HttpError } from "../shared/http.js";
import { randomUUID } from "node:crypto";
import type { ErrorRequestHandler } from "express";

const knownCodes = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "23505",
  "23503",
  "23502",
  "42P01",
  "42703",
  "53300",
  "57P01",
]);
function diagnostic(error: unknown) {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  const cause =
    record.cause && typeof record.cause === "object"
      ? (record.cause as Record<string, unknown>)
      : {};
  const code = [record.code, cause.code].find(
    (value) => typeof value === "string" && knownCodes.has(value),
  );
  const type =
    error instanceof TypeError
      ? "TypeError"
      : error instanceof RangeError
        ? "RangeError"
        : "Error";
  // Keep source locations, never error messages, SQL, arbitrary properties or stack text.
  const locations =
    typeof record.stack === "string"
      ? [
          ...record.stack
            .split("\n")
            .slice(1)
            .filter((line) => /^\s+at /.test(line))
            .join("\n")
            .matchAll(
              /(?:\/|\()(src\/(?:modules\/(?:auth|academies|staff|students|specialties|courses|cohorts|enrollments|receipts|settlements|teachers|expenses|reports|documents)\/[a-z.-]+|db\/[a-z.-]+|middlewares\/[a-z.-]+|app|server)\.[jt]s:\d+:\d+)/g,
            ),
        ]
          .map((match) => match[1])
          .slice(0, 5)
      : [];
  return { type, code, locations };
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  req,
  res,
  _next,
) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const cause =
    error && typeof error === "object"
      ? (error as { code?: string; cause?: { code?: string } })
      : {};
  const code = cause.code ?? cause.cause?.code;
  if (code && ["23505", "23503", "23514"].includes(code)) {
    res.status(code === "23505" ? 409 : 400).json({
      error:
        code === "23505"
          ? "Record already exists"
          : "Invalid relationship or value",
    });
    return;
  }
  const bodyError =
    error && typeof error === "object"
      ? (error as { type?: unknown }).type
      : undefined;
  const status =
    bodyError === "entity.parse.failed"
      ? 400
      : bodyError === "entity.too.large"
        ? 413
        : 500;
  if (status === 500) {
    const requestId = randomUUID();
    const method = [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "HEAD",
      "OPTIONS",
    ].includes(req.method)
      ? req.method
      : "OTHER";
    const route =
      typeof req.route?.path === "string" ? req.route.path : "(unmatched)";
    console.error("Unexpected request failure", {
      requestId,
      method,
      route,
      ...diagnostic(error),
    });
    if (!res.headersSent) res.set("X-Request-Id", requestId);
  }
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.status(status).json({
    error: status === 500 ? "Internal server error" : "Invalid request body",
  });
};
