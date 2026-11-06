import { inArray } from "drizzle-orm";
import { db } from "../src/db/client.js";
import {
  academies,
  users,
  academyMemberships,
} from "../src/db/schema/index.js";
import { hashPassword } from "../src/modules/auth/password-hash.js";
import { randomUUID } from "node:crypto";

type OwnedRecords = { academyIds: string[]; userIds: string[] };
const pending = new Set<OwnedRecords>();

// The optional checkpoint lets regression specs simulate a failed setup write.
export async function fixture(
  checkpoint?: (records: OwnedRecords) => Promise<void>,
) {
  const password = randomUUID();
  const academyId = randomUUID();
  const otherAcademyId = randomUUID();
  const managerId = randomUUID();
  const accountantId = randomUUID();
  const managerEmail = `${managerId}@example.test`;
  const accountantEmail = `${accountantId}@example.test`;
  const passwordHash = await hashPassword(password);
  const records = {
    academyIds: [academyId, otherAcademyId],
    userIds: [managerId, accountantId],
  };
  await db.transaction(async (tx) => {
    await tx.insert(academies).values([
      { id: academyId, name: "First" },
      { id: otherAcademyId, name: "Second" },
    ]);
    await tx.insert(users).values([
      { id: managerId, email: managerEmail, passwordHash },
      { id: accountantId, email: accountantEmail, passwordHash },
    ]);
    await checkpoint?.(records);
    await tx.insert(academyMemberships).values([
      { academyId, userId: managerId, role: "manager" },
      { academyId, userId: accountantId, role: "accountant" },
    ]);
  });
  pending.add(records);
  return {
    password,
    academyId,
    otherAcademyId,
    managerId,
    accountantId,
    managerEmail,
    accountantEmail,
  };
}

export async function cleanupFixtures(): Promise<void> {
  for (const records of pending) {
    await db.transaction(async (tx) => {
      // Memberships cascade only from the records owned by this fixture.
      await tx
        .delete(academies)
        .where(inArray(academies.id, records.academyIds));
      await tx.delete(users).where(inArray(users.id, records.userIds));
    });
    pending.delete(records);
  }
}
