import { z } from "zod";
export const monthInput = z
  .object({
    month: z
      .string()
      .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/)
      .refine((v) => v >= "1900-01" && v <= "9998-12"),
  })
  .strict();
