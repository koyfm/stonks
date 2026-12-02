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

export const outcomes = ['yes', 'no'] as const;
export type Outcome = (typeof outcomes)[number];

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
		marketId: text('market_id').references(() => market.id, { onDelete: 'set null' }),
		amount: integer('amount').notNull(),
		kind: text('kind', { enum: ledgerKinds }).notNull(),
		createdAt: createdAt()
	},
	(t) => [index('ledger_user_idx').on(t.userId, t.createdAt)]
);

export const marketStatuses = ['open', 'proposed', 'disputed', 'resolved'] as const;
export type MarketStatus = (typeof marketStatuses)[number];

export const market = sqliteTable(
	'market',
	{
		id: text('id').primaryKey(),
		question: text('question').notNull(),
		rules: text('rules').notNull(),
		creatorId: userRef('creator_id'),
		createdAt: createdAt(),
		closesAt: timestamp('closes_at').notNull(),
		status: text('status', { enum: marketStatuses }).notNull().default('open'),
		outcome: text('outcome', { enum: outcomes }),
		resolvedAt: timestamp('resolved_at'),
		volume: integer('volume').notNull().default(0)
	},
	(t) => [index('market_status_idx').on(t.status, t.closesAt)]
);
