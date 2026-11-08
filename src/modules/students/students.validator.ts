import { z } from "zod";
import {
  nameInput,
  idInput,
  positiveMoney,
  dateInput,
} from "../../shared/validation.js";
const baseInput = z
  .object({ name: nameInput, phone: z.string().trim().min(3).max(30) })
  .strict();
export const createInput = baseInput;
export const validatedCreate = baseInput;
export const updateInput = createInput
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0);
export type CreateInput = z.infer<typeof createInput>;
export type UpdateInput = z.infer<typeof updateInput>;
