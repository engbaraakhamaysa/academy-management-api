import { z } from "zod";
import {
  idInput,
  nameInput,
  positiveMoney,
  dateInput,
  pageInput,
} from "../../shared/validation.js";
export const createInput = z
  .object({ name: nameInput, phone: z.string().trim().min(3).max(30) })
  .strict();
export const updateInput = createInput
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0);
export type CreateInput = z.infer<typeof createInput>;
export type UpdateInput = z.infer<typeof updateInput>;
export const assignmentInput = z
  .object({ teacherId: idInput, cohortId: idInput, hourlyRate: positiveMoney })
  .strict();
export const timeInput = z
  .object({
    requestId: idInput,
    teacherId: idInput,
    assignmentId: idInput,
    taughtOn: dateInput,
    minutes: z.number().int().min(1).max(1440),
  })
  .strict();
export const paymentInput = z
  .object({
    requestId: idInput,
    teacherId: idInput,
    amount: positiveMoney,
    paidOn: dateInput,
    method: z.enum(["cash", "bank", "card"]),
  })
  .strict();
export const voidInput = z
  .object({ reason: z.string().trim().min(1).max(1000) })
  .strict();
export const assignmentQuery = pageInput.extend({
  cohortId: idInput.optional(),
  teacherId: idInput.optional(),
});
export type AssignmentInput = z.infer<typeof assignmentInput>;
export type TimeInput = z.infer<typeof timeInput>;
export type PaymentInput = z.infer<typeof paymentInput>;
