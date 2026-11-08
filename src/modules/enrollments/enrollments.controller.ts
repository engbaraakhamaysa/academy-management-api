import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput } from "../../shared/validation.js";
import { createInput, listInput } from "./enrollments.validator.js";
import { enroll } from "./enrollments.service.js";
import { balances, get } from "./enrollments.repository.js";
export const create: RequestHandler = async (req, res) => {
  const input = parse(createInput, req.body);
  res
    .status(201)
    .json(
      await enroll(context(res).academyId, input.studentId, input.cohortId),
    );
};
export const list: RequestHandler = async (req, res) => {
  const input = parse(listInput, req.query);
  res.json({ items: await balances(context(res).academyId, input.studentId) });
};
export const read: RequestHandler = async (req, res) => {
  res.json(await get(context(res).academyId, parse(idInput, req.params.id)));
};
