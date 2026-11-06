import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { users, academyMemberships } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http.js";
export async function createAccountant(
  academyId: string,
  email: string,
  passwordHash: string,
) {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email, passwordHash })
      .returning({ userId: users.id, email: users.email });
    if (!user) throw new Error("Accountant insert failed");
    await tx
      .insert(academyMemberships)
      .values({ academyId, userId: user.userId, role: "accountant" });
    return { ...user, role: "accountant" as const };
  });
}
export async function addMembership(academyId: string, email: string) {
  const [user] = await db
    .select({ userId: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, email));
  if (!user) throw new HttpError(404, "Account not found");
  await db
    .insert(academyMemberships)
    .values({ academyId, userId: user.userId, role: "accountant" });
  return { ...user, role: "accountant" as const };
}
export async function removeAccountant(academyId: string, userId: string) {
  const rows = await db
    .delete(academyMemberships)
    .where(
      and(
        eq(academyMemberships.academyId, academyId),
        eq(academyMemberships.userId, userId),
        eq(academyMemberships.role, "accountant"),
      ),
    )
    .returning();
  if (!rows.length) throw new HttpError(404, "Accountant membership not found");
}
