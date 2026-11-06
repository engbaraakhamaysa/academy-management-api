import { z } from "zod";
import { idInput } from "../../shared/validation.js";
export const createInput = z
  .object({ studentId: idInput, cohortId: idInput })
  .strict();
export const listInput = z.object({ studentId: idInput }).strict();
