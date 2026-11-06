import { db } from '../src/db/client.js';
import { academies, users, academyMemberships } from '../src/db/schema/index.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import { randomUUID } from 'node:crypto';
export async function fixture() {
  const password = randomUUID();
  const academyId = randomUUID(); const otherAcademyId = randomUUID();
  const managerId = randomUUID(); const accountantId = randomUUID();
  const managerEmail = `${managerId}@example.test`; const accountantEmail = `${accountantId}@example.test`;
  const passwordHash = await hashPassword(password);
  await db.insert(academies).values([{ id: academyId, name: 'First' }, { id: otherAcademyId, name: 'Second' }]);
  await db.insert(users).values([{ id: managerId, email: managerEmail, passwordHash }, { id: accountantId, email: accountantEmail, passwordHash }]);
  await db.insert(academyMemberships).values([{ academyId, userId: managerId, role: 'manager' }, { academyId, userId: accountantId, role: 'accountant' }]);
  return { password, academyId, otherAcademyId, managerId, accountantId, managerEmail, accountantEmail };
}
