import { z } from "zod";
import { idInput, positiveMoney, dateInput } from "../../shared/validation.js";
const reason = z.string().trim().min(1).max(1000);
const event = z
  .object({ requestId: idInput, effectiveOn: dateInput, reason })
  .strict();
export const withdrawInput = event;
export const transferInput = event.extend({ cohortId: idInput });
export const creditInput = z
  .object({
    requestId: idInput,
    studentId: idInput,
    fromEnrollmentId: idInput,
    toEnrollmentId: idInput,
    amount: positiveMoney,
  })
  .strict();
export const refundInput = z
  .object({
    requestId: idInput,
    studentId: idInput,
    enrollmentId: idInput,
    amount: positiveMoney,
    paidOn: dateInput,
    reason,
  })
  .strict();
export const reverseInput = z.object({ reason }).strict();
export const refundReverseInput = reverseInput.extend({
  returnedOn: dateInput,
});
export type ChangeInput = z.infer<typeof withdrawInput> & { cohortId?: string };
export type CreditInput = z.infer<typeof creditInput>;
export type RefundInput = z.infer<typeof refundInput>;
