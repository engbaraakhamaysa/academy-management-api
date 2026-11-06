import { pgTable, pgEnum, uuid, text, primaryKey, check, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const academyRole = pgEnum('academy_role', ['manager', 'accountant']);
export const academies = pgTable('academies', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
});
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
}, (table) => [
  uniqueIndex('users_email_unique').on(table.email),
  check('users_email_normalized', sql`${table.email} = lower(trim(${table.email}))`),
]);
export const academyMemberships = pgTable('academy_memberships', {
  academyId: uuid('academy_id').notNull().references(() => academies.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: academyRole('role').notNull(),
}, (table) => [primaryKey({ columns: [table.academyId, table.userId] })]);
