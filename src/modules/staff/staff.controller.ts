import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import {
  accountantInput,
  membershipInput,
  staffId,
} from "./staff.validator.js";
import { provisionAccountant } from "./staff.service.js";
import { addMembership, removeAccountant } from "./staff.repository.js";
export const create: RequestHandler = async (req, res) => {
  const { academyId } = context(res);
  const input = parse(accountantInput, req.body);
  res
    .status(201)
    .json(await provisionAccountant(academyId, input.email, input.password));
};
export const attach: RequestHandler = async (req, res) => {
  const { academyId } = context(res);
  const input = parse(membershipInput, req.body);
  res.status(201).json(await addMembership(academyId, input.email));
};
export const remove: RequestHandler = async (req, res) => {
  await removeAccountant(
    context(res).academyId,
    parse(staffId, req.params.userId),
  );
  res.status(204).end();
};
