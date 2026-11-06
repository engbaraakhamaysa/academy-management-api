import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput } from "../../shared/validation.js";
import {
  paymentInput,
  voidInput,
  suggestionInput,
  receiptList,
} from "./receipts.validator.js";
import { confirm, voidReceipt, suggestion } from "./receipts.service.js";
import * as repository from "./receipts.repository.js";
export const create: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await confirm(ctx.academyId, ctx.userId, parse(paymentInput, req.body)),
    );
};
export const read: RequestHandler = async (req, res) => {
  res.json(
    await repository.get(context(res).academyId, parse(idInput, req.params.id)),
  );
};
export const list: RequestHandler = async (req, res) => {
  const q = parse(receiptList, req.query);
  res.json({
    items: await repository.list(
      context(res).academyId,
      q.limit,
      q.offset,
      q.studentId,
    ),
  });
};
export const voidConfirmed: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res.json(
    await voidReceipt(
      ctx.academyId,
      ctx.userId,
      parse(idInput, req.params.id),
      parse(voidInput, req.body).reason,
    ),
  );
};
export const preview: RequestHandler = async (req, res) => {
  const q = parse(suggestionInput, req.query);
  res.json({
    allocations: await suggestion(
      context(res).academyId,
      q.studentId,
      q.amount,
    ),
  });
};
