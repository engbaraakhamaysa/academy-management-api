import { seedDemo } from "./seed-demo.js";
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
      let managerId = "";
      for (const role of ["manager", "accountant"] as const) {
        const email = `${role}.${suffix}@example.test`;
        const [user] = await tx
          .insert(users)
          .values({ email, passwordHash })
          .onConflictDoUpdate({ target: users.email, set: { passwordHash } })
          .returning({ id: users.id });
        if (!user) throw new Error("Seed user was not created");
        if (role === "manager") managerId = user.id;
        await tx
          .insert(academyMemberships)
          .values({ academyId, userId: user.id, role })
          .onConflictDoUpdate({
            target: [academyMemberships.academyId, academyMemberships.userId],
            set: { role },
          });
      }
      await seedDemo(tx, academyId, managerId, suffix);
    }
  });
  console.log(
    "Seeded two local academies, four accounts and demo academic records. See README for IDs and emails.",
  );
} catch {
  console.error(
    "Local seed failed; transaction rolled back. Verify local configuration and migrations.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
