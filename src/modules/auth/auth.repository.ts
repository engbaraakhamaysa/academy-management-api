import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { users, academies, academyMemberships } from "../../db/schema/index.js";
export async function findUserByEmail(email: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return user;
}

export async function findIdentity(userId: string) {
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) return null;
  const memberships = await db
    .select({
      academy: {
        id: academies.id,
        name: academies.name,
        currency: academies.currency,
      },
      role: academyMemberships.role,
    })
    .from(academyMemberships)
    .innerJoin(academies, eq(academies.id, academyMemberships.academyId))
    .where(eq(academyMemberships.userId, userId))
    .orderBy(academies.name, academies.id);
  return { user, memberships };
}
