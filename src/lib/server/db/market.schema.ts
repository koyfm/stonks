import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { user } from './auth.schema.ts';

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });
const createdAt = () =>
	timestamp('created_at')
		.notNull()
		.$defaultFn(() => new Date());
const userRef = (name: string) =>
	text(name)
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' });

export const roles = ['user', 'resolver', 'admin'] as const;
export type Role = (typeof roles)[number];

export const profile = sqliteTable(
	'profile',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => user.id, { onDelete: 'cascade' }),
		role: text('role', { enum: roles }).notNull().default('user'),
		balance: integer('balance').notNull(),
		reputation: integer('reputation').notNull(),
		lastClaimDay: text('last_claim_day')
	},
	(t) => [check('balance_non_negative', sql`${t.balance} >= 0`)]
);

export const ledgerKinds = ['signup', 'daily'] as const;
export type LedgerKind = (typeof ledgerKinds)[number];

export const ledger = sqliteTable(
	'ledger',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		userId: userRef('user_id'),
		amount: integer('amount').notNull(),
		kind: text('kind', { enum: ledgerKinds }).notNull(),
		createdAt: createdAt()
	},
	(t) => [index('ledger_user_idx').on(t.userId, t.createdAt)]
);
