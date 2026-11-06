import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { academies, academyMemberships, users } from "../../db/schema/index.js";
export async function findMembership(academyId: string, userId: string) {
  const [membership] = await db
    .select({
      academy: { id: academies.id, name: academies.name },
      role: academyMemberships.role,
    })
    .from(academyMemberships)
    .innerJoin(academies, eq(academies.id, academyMemberships.academyId))
    .where(
      and(
        eq(academyMemberships.academyId, academyId),
        eq(academyMemberships.userId, userId),
      ),
    );
  return membership;
}
export async function listMemberships(academyId: string) {
  return db
    .select({
      userId: users.id,
      email: users.email,
      role: academyMemberships.role,
    })
    .from(academyMemberships)
    .innerJoin(users, eq(users.id, academyMemberships.userId))
    .where(eq(academyMemberships.academyId, academyId))
    .orderBy(users.email);
}
