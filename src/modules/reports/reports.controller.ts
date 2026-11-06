import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput, pageInput } from "../../shared/validation.js";
import { monthInput } from "./reports.validator.js";
import * as repository from "./reports.repository.js";
export const student: RequestHandler = async (req, res) => {
  res.json(
    await repository.studentStatement(
      context(res).academyId,
      parse(idInput, req.params.id),
    ),
  );
};
export const outstanding: RequestHandler = async (req, res) => {
  const q = parse(pageInput, req.query);
  res.json({
    currency: "ILS",
    items: await repository.outstanding(
      context(res).academyId,
      q.limit,
      q.offset,
    ),
  });
};
export const monthly: RequestHandler = async (req, res) => {
  res.json(
    await repository.monthly(
      context(res).academyId,
      parse(monthInput, req.query).month,
    ),
  );
};
