import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput, pageInput } from "../../shared/validation.js";
import * as validator from "./teachers.validator.js";
import * as repository from "./teachers.repository.js";
import * as ledger from "./teacher-ledger.repository.js";
import * as service from "./teachers.service.js";
import { safeMovement } from "../../shared/ledger.js";
export const list: RequestHandler = async (req, res) => {
  const q = parse(pageInput, req.query);
  res.json({
    items: await repository.list(context(res).academyId, q.limit, q.offset),
  });
};
export const get: RequestHandler = async (req, res) => {
  res.json(
    await repository.get(context(res).academyId, parse(idInput, req.params.id)),
  );
};
export const create: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(
      await repository.create(
        context(res).academyId,
        parse(validator.createInput, req.body),
      ),
    );
};
export const update: RequestHandler = async (req, res) => {
  res.json(
    await repository.update(
      context(res).academyId,
      parse(idInput, req.params.id),
      parse(validator.updateInput, req.body),
    ),
  );
};
export const assign: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(
      await service.assign(
        context(res).academyId,
        parse(validator.assignmentInput, req.body),
      ),
    );
};
export const assignments: RequestHandler = async (req, res) => {
  const q = parse(validator.assignmentQuery, req.query);
  res.json({
    items: await ledger.assignments(
      context(res).academyId,
      q.limit,
      q.offset,
      q.cohortId,
      q.teacherId,
    ),
  });
};
export const time: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await service.logTime(
        ctx.academyId,
        ctx.userId,
        parse(validator.timeInput, req.body),
      ),
    );
};
export const pay: RequestHandler = async (req, res) => {
  const ctx = context(res);
  res
    .status(201)
    .json(
      await service.pay(
        ctx.academyId,
        ctx.userId,
        parse(validator.paymentInput, req.body),
      ),
    );
};
export const readPayment: RequestHandler = async (req, res) => {
  res.json(
    safeMovement(
      await ledger.getPayment(
        context(res).academyId,
        parse(idInput, req.params.id),
      ),
    ),
  );
};
export const voidEntry =
  (kind: "time" | "payment"): RequestHandler =>
  async (req, res) => {
    const ctx = context(res);
    res.json(
      await service.voidEntry(
        ctx.academyId,
        ctx.userId,
        parse(idInput, req.params.id),
        parse(validator.voidInput, req.body).reason,
        kind,
      ),
    );
  };
export const statement: RequestHandler = async (req, res) => {
  res.json(
    await service.statement(
      context(res).academyId,
      parse(idInput, req.params.id),
    ),
  );
};
