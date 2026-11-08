import { z } from "zod";
import { idInput, positiveMoney, dateInput } from "../../shared/validation.js";
export const expenseInput = z
  .object({
    requestId: idInput,
    amount: positiveMoney,
    paidOn: dateInput,
    category: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(1000),
    method: z.enum(["cash", "bank", "card"]),
  })
  .strict();
export type ExpenseInput = z.infer<typeof expenseInput>;
