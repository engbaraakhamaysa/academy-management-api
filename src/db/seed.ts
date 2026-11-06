import "dotenv/config";
import { assertLocalSeedTarget } from "./local-seed-target.js";
import { academies, users, academyMemberships } from "./schema/index.js";
import { hashPassword } from "../modules/auth/password-hash.js";

assertLocalSeedTarget(process.env);
const { db, pool } = await import("./client.js");
try {
  const password = process.env.LOCAL_SEED_PASSWORD;
  if (!password || password.length < 12)
    throw new Error("Set LOCAL_SEED_PASSWORD to at least 12 characters");
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    for (const [suffix, academyId] of [
      ["one", "10000000-0000-4000-8000-000000000001"],
      ["two", "10000000-0000-4000-8000-000000000002"],
    ] as const) {
      await tx
        .insert(academies)
        .values({ id: academyId, name: `Local academy ${suffix}` })
        .onConflictDoNothing();
      for (const role of ["manager", "accountant"] as const) {
        const email = `${role}.${suffix}@example.test`;
        const [user] = await tx
          .insert(users)
          .values({ email, passwordHash })
          .onConflictDoUpdate({ target: users.email, set: { passwordHash } })
          .returning({ id: users.id });
        if (!user) throw new Error("Seed user was not created");
        await tx
          .insert(academyMemberships)
          .values({ academyId, userId: user.id, role })
          .onConflictDoUpdate({
            target: [academyMemberships.academyId, academyMemberships.userId],
            set: { role },
          });
      }
    }
  });
  console.log(
    "Seeded two local academies and four accounts. See README for IDs and emails.",
  );
} finally {
  await pool.end();
}
