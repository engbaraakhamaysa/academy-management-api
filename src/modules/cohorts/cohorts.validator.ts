import { z } from "zod";
import {
  nameInput,
  idInput,
  positiveMoney,
  dateInput,
} from "../../shared/validation.js";
const baseInput = z
  .object({
    name: nameInput,
    courseId: idInput,
    price: positiveMoney,
    startsOn: dateInput,
    endsOn: dateInput,
    trainingType: z.enum(["regular", "intensive"]),
  })
  .strict();
export const createInput = baseInput;
export const validatedCreate = baseInput.refine(
  (v) => !v.startsOn || !v.endsOn || v.endsOn > v.startsOn,
);
export const updateInput = createInput
  .omit({ courseId: true })
  .extend({ active: z.boolean().optional() })
  .refine((v) => !v.startsOn || !v.endsOn || v.endsOn > v.startsOn);
export type CreateInput = z.infer<typeof createInput>;
export type UpdateInput = z.infer<typeof updateInput>;
