import { z } from "zod";
export const accountantInput = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z.string().min(12).max(1024),
  })
  .strict();
export const membershipInput = accountantInput.pick({ email: true });
export const staffId = z.uuid();
