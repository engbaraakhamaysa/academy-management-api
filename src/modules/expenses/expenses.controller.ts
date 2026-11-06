import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput, pageInput } from "../../shared/validation.js";
import { expenseInput } from "./expenses.validator.js";
import { voidInput } from "../teachers/teachers.validator.js";
import * as repository from "./expenses.repository.js";
export const create: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await repository.create(
        ctx.academyId,
        ctx.userId,
        parse(expenseInput, req.body),
      ),
    );
};
export const read: RequestHandler = async (req, res) => {
  res.json(
    await repository.get(context(res).academyId, parse(idInput, req.params.id)),
  );
};
export const list: RequestHandler = async (req, res) => {
  const q = parse(pageInput, req.query);
  res.json({
    items: await repository.list(context(res).academyId, q.limit, q.offset),
  });
};
export const voidExpense: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res.json(
    await repository.voidExpense(
      ctx.academyId,
      ctx.userId,
      parse(idInput, req.params.id),
      parse(voidInput, req.body).reason,
    ),
  );
};
