import "dotenv/config";
import { z } from "zod";
import { hashPassword } from "../modules/auth/password-hash.js";
const input = z
  .object({
    ACADEMY_NAME: z.string().trim().min(1).max(200),
    MANAGER_EMAIL: z.email().transform((v) => v.toLowerCase()),
    MANAGER_PASSWORD: z.string().min(12).max(1024),
  })
  .safeParse(process.env);
if (!input.success)
  throw new Error(
    "Set ACADEMY_NAME, MANAGER_EMAIL and MANAGER_PASSWORD (12+ characters)",
  );
const { db, pool } = await import("./client.js");
const { academies, users, academyMemberships } =
  await import("./schema/index.js");
try {
  const passwordHash = await hashPassword(input.data.MANAGER_PASSWORD);
  const id = await db.transaction(async (tx) => {
    const [academy] = await tx
      .insert(academies)
      .values({ name: input.data.ACADEMY_NAME })
      .returning();
    const [user] = await tx
      .insert(users)
      .values({ email: input.data.MANAGER_EMAIL, passwordHash })
      .returning();
    if (!academy || !user) throw new Error("Provisioning failed");
    await tx
      .insert(academyMemberships)
      .values({ academyId: academy.id, userId: user.id, role: "manager" });
    return academy.id;
  });
  console.log(`Provisioned academy ${id} (ILS)`);
} catch {
  console.error(
    "Manager provisioning failed; no records committed. Use a new email and check database availability.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
