import { z } from "zod";
import {
  idInput,
  positiveMoney,
  dateInput,
  pageInput,
} from "../../shared/validation.js";
export const paymentInput = z
  .object({
    requestId: idInput,
    studentId: idInput,
    amount: positiveMoney,
    method: z.enum(["cash", "bank", "card"]),
    paidOn: dateInput,
    allocations: z
      .array(
        z.object({ enrollmentId: idInput, amount: positiveMoney }).strict(),
      )
      .min(1)
      .max(200)
      .optional(),
  })
  .strict();
export type PaymentInput = z.infer<typeof paymentInput>;
export const voidInput = z
  .object({ reason: z.string().trim().min(1).max(1000) })
  .strict();
export const suggestionInput = z
  .object({ studentId: idInput, amount: positiveMoney })
  .strict();
export const receiptList = pageInput.extend({ studentId: idInput.optional() });
