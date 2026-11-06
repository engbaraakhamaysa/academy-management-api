import { z } from "zod";
export const idInput = z.uuid();
export const moneyInput = z.string().regex(/^(0|[1-9][0-9]{0,9})\.[0-9]{2}$/);
export const positiveMoney = moneyInput.refine(
  (v) => BigInt(v.replace(".", "")) > 0n,
);
export const dateInput = z.iso.date();
export const nameInput = z.string().trim().min(1).max(200);
export const pageInput = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).max(1000000).default(0),
  })
  .strict();
