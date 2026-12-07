import { priceOf, sellValue, yesChance } from '#lib/amm.ts';
import type { PricePoint } from '#lib/history.ts';
import { and, asc, desc, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { getProfile, UserError } from '../accounts.ts';
import { user } from '../db/auth.schema.ts';
import { ledger, market, position, resolution, trade } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';
import { getSettings } from '../settings.ts';
import { disputeDeadline } from './resolution.ts';
import { poolOf } from './trading.ts';

const SPARKLINE_POINTS = 40;

export function priceHistory(db: Db, marketIds: string[], maxPoints?: number) {
	const byMarket = new Map<string, PricePoint[]>();
	if (marketIds.length === 0) return byMarket;

	const byMarketInOrder = sql`partition by ${trade.marketId} order by ${trade.id}`;
	const numbered = db.$with('numbered').as(
		db
			.select({
				id: trade.id,
				marketId: trade.marketId,
				t: trade.createdAt,
				price: trade.yesPrice,
				index: sql<number>`row_number() over (${byMarketInOrder}) - 1`.as('index'),
				total: sql<number>`count(*) over (partition by ${trade.marketId})`.as('total')
			})
			.from(trade)
			.where(inArray(trade.marketId, marketIds))
	);

	const { index, total } = numbered;
	const points = sql`cast(${maxPoints} as integer)`;
	const step = sql`(${total} + ${points} - 1) / ${points}`;
	const everyStepAndLast = sql`${index} % ${step} = 0 or ${index} = ${total} - 1`;

	const rows = db
		.with(numbered)
		.select({ marketId: numbered.marketId, t: numbered.t, price: numbered.price })
		.from(numbered)
		.where(maxPoints ? everyStepAndLast : undefined)
		.orderBy(asc(numbered.id))
		.all();
	for (const { marketId, ...point } of rows) {
		const list = byMarket.get(marketId) ?? [];
		list.push(point);
		byMarket.set(marketId, list);
	}
	return byMarket;
}

const listedStatuses = {
	active: { published: ['open', 'proposed', 'disputed'], unpublished: 'pending' },
	resolved: { published: ['resolved', 'cancelled'], unpublished: 'rejected' }
} as const;

export function listMarkets(db: Db, filter: 'active' | 'resolved', viewerId?: string) {
	const { published, unpublished } = listedStatuses[filter];
	const rows = db
		.select()
		.from(market)
		.where(
			or(
				inArray(market.status, published),
				viewerId ? and(eq(market.status, unpublished), eq(market.creatorId, viewerId)) : undefined
			)
		)
		.orderBy(
			filter === 'resolved' ? desc(market.resolvedAt) : desc(market.volume),
			desc(market.createdAt)
		)
		.all();
	const ids = rows.map((m) => m.id);
	const history = priceHistory(db, ids, SPARKLINE_POINTS);
	return rows.map((m) => ({
		...m,
		chance: yesChance(poolOf(m)),
		history: history.get(m.id) ?? []
	}));
}

function slugify(text: string) {
	const slug = text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 60)
		.replace(/-$/, '');
	return `${slug || 'market'}-${crypto.randomUUID().slice(0, 6)}`;
}

export function createMarket(
	db: Db,
	input: { creatorId: string; question: string; rules: string; closesAt: Date },
	now: Date
) {
	const question = input.question.trim();
	const rules = input.rules.trim();
	if (question.length < 5 || question.length > 200)
		throw new UserError('The question should be between 5 and 200 characters');
	if (!rules) throw new UserError('Describe how the market resolves');
	if (Number.isNaN(input.closesAt.getTime()) || input.closesAt <= now)
		throw new UserError('The closing time must be in the future');

	const settings = getSettings(db);
	const needsApproval =
		settings.requireMarketApproval && !getProfile(db, input.creatorId).canApprove;
	const id = slugify(question);
	db.insert(market)
		.values({
			id,
			status: needsApproval ? 'pending' : 'open',
			question,
			rules,
			creatorId: input.creatorId,
			closesAt: input.closesAt,
			liquidity: settings.marketLiquidity,
			createdAt: now
		})
		.run();
	return id;
}

const proposer = alias(user, 'proposer');
const disputer = alias(user, 'disputer');
const decider = alias(user, 'decider');

export function getMarketPage(db: Db, id: string, userId: string | undefined) {
	const row = db
		.select({ market, creatorName: user.name })
		.from(market)
		.innerJoin(user, eq(user.id, market.creatorId))
		.where(eq(market.id, id))
		.get();
	if (!row) return null;

	const r = db
		.select({
			resolution,
			proposerName: proposer.name,
			disputerName: disputer.name,
			deciderName: decider.name
		})
		.from(resolution)
		.innerJoin(proposer, eq(proposer.id, resolution.proposerId))
		.leftJoin(disputer, eq(disputer.id, resolution.disputerId))
		.leftJoin(decider, eq(decider.id, resolution.deciderId))
		.where(eq(resolution.marketId, id))
		.get();

	const trades = db
		.select({
			shares: trade.shares,
			credits: trade.credits,
			createdAt: trade.createdAt,
			side: trade.side,
			outcome: trade.outcome,
			name: user.name
		})
		.from(trade)
		.innerJoin(user, eq(user.id, trade.userId))
		.where(eq(trade.marketId, id))
		.orderBy(desc(trade.id))
		.limit(20)
		.all();

	const positions = userId
		? db
				.select()
				.from(position)
				.where(and(eq(position.marketId, id), eq(position.userId, userId), gt(position.shares, 0)))
				.all()
		: [];

	return {
		market: row.market,
		creatorName: row.creatorName,
		chance: yesChance(poolOf(row.market)),
		pool: poolOf(row.market),
		resolution: r
			? {
					...r.resolution,
					proposerName: r.proposerName,
					disputerName: r.disputerName,
					deciderName: r.deciderName,
					disputeDeadline: disputeDeadline(r.resolution)
				}
			: null,
		trades,
		history: priceHistory(db, [id]).get(id) ?? [],
		positions
	};
}

function openPositions(db: Db, userId: string) {
	const rows = db
		.select({ position, market })
		.from(position)
		.innerJoin(market, eq(market.id, position.marketId))
		.where(
			and(
				eq(position.userId, userId),
				gt(position.shares, 0),
				inArray(market.status, ['open', 'proposed', 'disputed'])
			)
		)
		.all();
	return rows.map(({ position: p, market: m }) => {
		const pool = poolOf(m);
		return {
			...p,
			market: m,
			price: priceOf(pool, p.outcome),
			value: sellValue(pool, p.outcome, p.shares)
		};
	});
}

export function portfolioValue(db: Db, userId: string, balance: number) {
	return balance + openPositions(db, userId).reduce((sum, p) => sum + p.value, 0);
}

export function getPortfolio(db: Db, userId: string) {
	return {
		positions: openPositions(db, userId),
		activity: db
			.select({ entry: ledger, question: market.question })
			.from(ledger)
			.leftJoin(market, eq(market.id, ledger.marketId))
			.where(eq(ledger.userId, userId))
			.orderBy(desc(ledger.id))
			.limit(50)
			.all()
			.map((e) => ({ ...e.entry, question: e.question }))
	};
}

export function listDisputes(db: Db) {
	return db
		.select({ market, resolution })
		.from(resolution)
		.innerJoin(market, eq(market.id, resolution.marketId))
		.where(eq(resolution.status, 'disputed'))
		.orderBy(resolution.disputedAt)
		.all();
}
