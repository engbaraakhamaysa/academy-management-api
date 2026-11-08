import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput } from "../../shared/validation.js";
import { documentQuery } from "./documents.validator.js";
import { source } from "./documents.repository.js";
import { renderDocument } from "./documents.renderer.js";
export const document =
  (kind: "receipt" | "refund" | "teacher-payment"): RequestHandler =>
  async (req, res) => {
    const id = parse(idInput, req.params.id);
    const query = parse(documentQuery, req.query);
    const data = await source(context(res).academyId, id, kind);
    res
      .set({
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `${query.download === "true" ? "attachment" : "inline"}; filename="${kind}-${id}.html"`,
      })
      .type("html")
      .send(renderDocument(kind, data));
  };
