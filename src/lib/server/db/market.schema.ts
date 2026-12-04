import type { AuditDetails } from '#lib/audit.ts';
import { sql } from 'drizzle-orm';
import {
	blob,
	check,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text
} from 'drizzle-orm/sqlite-core';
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

export const profile = sqliteTable(
	'profile',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => user.id, { onDelete: 'cascade' }),
		balance: integer('balance').notNull(),
		reputation: integer('reputation').notNull(),
		lastClaimDay: text('last_claim_day')
	},
	(t) => [check('balance_non_negative', sql`${t.balance} >= 0`)]
);

export const ledgerKinds = [
	'signup',
	'daily',
	'order_hold',
	'order_release',
	'trade',
	'payout',
	'bond_hold',
	'bond_return',
	'bond_reward',
	'refund',
	'admin_adjust'
] as const;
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

export const marketStatuses = [
	'pending',
	'rejected',
	'open',
	'proposed',
	'disputed',
	'resolved',
	'cancelled'
] as const;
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
		lastPrice: integer('last_price'),
		volume: integer('volume').notNull().default(0),
		hasImage: integer('has_image', { mode: 'boolean' }).notNull().default(false),
		reviewerId: text('reviewer_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at'),
		rejectionReason: text('rejection_reason')
	},
	(t) => [index('market_status_idx').on(t.status, t.closesAt)]
);

export const orderSides = ['buy', 'sell'] as const;
export type OrderSide = (typeof orderSides)[number];
export const orderStatuses = ['open', 'filled', 'cancelled'] as const;

export const order = sqliteTable(
	'order',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		marketId: text('market_id')
			.notNull()
			.references(() => market.id, { onDelete: 'cascade' }),
		userId: userRef('user_id'),
		outcome: text('outcome', { enum: outcomes }).notNull(),
		side: text('side', { enum: orderSides }).notNull(),
		price: integer('price').notNull(),
		shares: integer('shares').notNull(),
		remaining: integer('remaining').notNull(),
		status: text('status', { enum: orderStatuses }).notNull().default('open'),
		createdAt: createdAt()
	},
	(t) => [
		index('order_book_idx').on(t.marketId, t.status),
		index('order_user_idx').on(t.userId, t.status)
	]
);

export const trade = sqliteTable(
	'trade',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		marketId: text('market_id')
			.notNull()
			.references(() => market.id, { onDelete: 'cascade' }),
		makerOrderId: integer('maker_order_id')
			.notNull()
			.references(() => order.id),
		takerOrderId: integer('taker_order_id')
			.notNull()
			.references(() => order.id),
		yesPrice: integer('yes_price').notNull(),
		shares: integer('shares').notNull(),
		createdAt: createdAt()
	},
	(t) => [index('trade_market_idx').on(t.marketId, t.createdAt)]
);

export const position = sqliteTable(
	'position',
	{
		marketId: text('market_id')
			.notNull()
			.references(() => market.id, { onDelete: 'cascade' }),
		userId: userRef('user_id'),
		outcome: text('outcome', { enum: outcomes }).notNull(),
		shares: integer('shares').notNull().default(0),
		cost: integer('cost').notNull().default(0)
	},
	(t) => [
		primaryKey({ columns: [t.marketId, t.userId, t.outcome] }),
		index('position_user_idx').on(t.userId)
	]
);

export const resolutionStatuses = ['pending', 'disputed', 'accepted', 'overturned'] as const;

export const resolution = sqliteTable('resolution', {
	marketId: text('market_id')
		.primaryKey()
		.references(() => market.id, { onDelete: 'cascade' }),
	outcome: text('outcome', { enum: outcomes }).notNull(),
	status: text('status', { enum: resolutionStatuses }).notNull().default('pending'),
	proposerId: userRef('proposer_id'),
	proposedAt: createdAt(),
	bond: integer('bond').notNull().default(100),
	disputeWindowHours: integer('dispute_window_hours').notNull().default(2),
	disputerId: text('disputer_id').references(() => user.id, { onDelete: 'set null' }),
	disputedAt: timestamp('disputed_at'),
	deciderId: text('decider_id').references(() => user.id, { onDelete: 'set null' }),
	decidedAt: timestamp('decided_at')
});

export const marketImage = sqliteTable('market_image', {
	marketId: text('market_id')
		.primaryKey()
		.references(() => market.id, { onDelete: 'cascade' }),
	type: text('type').notNull(),
	data: blob('data', { mode: 'buffer' }).notNull()
});

export const setting = sqliteTable('setting', {
	key: text('key').primaryKey(),
	value: integer('value').notNull()
});

export const auditActions = [
	'role',
	'credits',
	'reputation',
	'ban',
	'unban',
	'delete_user',
	'settings',
	'cancel_market',
	'delete_market',
	'approve_market',
	'reject_market',
	'export',
	'import',
	'delete_backup'
] as const;
export type AuditAction = (typeof auditActions)[number];

export const audit = sqliteTable(
	'audit',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
		targetId: text('target_id').references(() => user.id, { onDelete: 'set null' }),
		action: text('action', { enum: auditActions }).notNull(),
		details: text('details', { mode: 'json' }).$type<AuditDetails>().notNull(),
		createdAt: createdAt()
	},
	(t) => [index('audit_created_idx').on(t.createdAt), index('audit_target_idx').on(t.targetId)]
);
