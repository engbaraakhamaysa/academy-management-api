import { pgTable, uuid, text } from 'drizzle-orm/pg-core';

export const academies = pgTable('academies', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
});
