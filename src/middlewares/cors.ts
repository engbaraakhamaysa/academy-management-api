import type { RequestHandler } from "express";
export function frontendCors(
  origin = process.env.FRONTEND_ORIGIN,
): RequestHandler {
  if (origin) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error("FRONTEND_ORIGIN must be an HTTP(S) origin");
    }
    if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin)
      throw new Error(
        "FRONTEND_ORIGIN must be an HTTP(S) origin without a path",
      );
  }
  return (req, res, next) => {
    if (origin) {
      res.vary("Origin");
      if (req.get("Origin") === origin) {
        res.set({
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type",
          "Access-Control-Expose-Headers": "Content-Disposition, X-Request-Id",
        });
        if (req.method === "OPTIONS") {
          res.status(204).end();
          return;
        }
      }
    }
    next();
  };
}
