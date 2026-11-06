import { z } from "zod";
export const documentQuery = z
  .object({ download: z.enum(["true", "false"]).default("false") })
  .strict();
