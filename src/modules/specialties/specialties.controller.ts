import type { RequestHandler } from "express";
import { context, parse } from "../../shared/http.js";
import { idInput, pageInput } from "../../shared/validation.js";
import { validatedCreate, updateInput } from "./specialties.validator.js";
import * as repository from "./specialties.repository.js";
export const list: RequestHandler = async (req, res) => {
  const page = parse(pageInput, req.query);
  res.json({
    items: await repository.list(
      context(res).academyId,
      page.limit,
      page.offset,
    ),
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
        parse(validatedCreate, req.body),
      ),
    );
};
export const update: RequestHandler = async (req, res) => {
  res.json(
    await repository.update(
      context(res).academyId,
      parse(idInput, req.params.id),
      parse(updateInput, req.body),
    ),
  );
};
