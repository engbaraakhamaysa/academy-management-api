import { safeMovement } from "../../shared/ledger.js";
import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput } from "../../shared/validation.js";
import { get } from "../enrollments/enrollments.repository.js";
import * as service from "./settlements.service.js";
import * as repository from "./settlements.repository.js";
import * as validator from "./settlements.validator.js";
export const mutate =
  (kind: "transfer" | "withdraw" | "switch"): RequestHandler =>
  async (req, res) => {
    const ctx = context(res);
    const input = parse(
      kind === "withdraw" ? validator.withdrawInput : validator.transferInput,
      req.body,
    );
    res.json(
      await service.change(
        ctx.academyId,
        ctx.userId,
        parse(idInput, req.params.id),
        kind,
        input,
      ),
    );
  };
export const history: RequestHandler = async (req, res) => {
  const ctx = context(res);
  const id = parse(idInput, req.params.id);
  await get(ctx.academyId, id);
  res.json(await repository.history(ctx.academyId, id));
};
export const credit: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await service.applyCredit(
        ctx.academyId,
        ctx.userId,
        parse(validator.creditInput, req.body),
      ),
    );
};
export const refund: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await service.refund(
        ctx.academyId,
        ctx.userId,
        parse(validator.refundInput, req.body),
      ),
    );
};
export const readRefund: RequestHandler = async (req, res) => {
  res.json(
    safeMovement(
      await repository.findRefund(
        context(res).academyId,
        parse(idInput, req.params.id),
      ),
    ),
  );
};
export const readCredit: RequestHandler = async (req, res) => {
  res.json(
    safeMovement(
      await repository.findCredit(
        context(res).academyId,
        parse(idInput, req.params.id),
      ),
    ),
  );
};
export const reverseCredit: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res.json(
    await service.reverseCredit(
      ctx.academyId,
      ctx.userId,
      parse(idInput, req.params.id),
      parse(validator.reverseInput, req.body).reason,
    ),
  );
};
export const reverseRefund: RequestHandler = async (req, res) => {
  const ctx = context(res);
  const input = parse(validator.refundReverseInput, req.body);
  res.json(
    await service.reverseRefund(
      ctx.academyId,
      ctx.userId,
      parse(idInput, req.params.id),
      input.reason,
      input.returnedOn,
    ),
  );
};
