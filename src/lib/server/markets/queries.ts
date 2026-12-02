import { desc, eq, inArray } from 'drizzle-orm';
import { UserError } from '../accounts.ts';
import { user } from '../db/auth.schema.ts';
import { market } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';

export function listMarkets(db: Db, filter: 'active' | 'resolved') {
	return db
		.select()
		.from(market)
		.where(
			filter === 'resolved'
				? eq(market.status, 'resolved')
				: inArray(market.status, ['open', 'proposed', 'disputed'])
		)
		.orderBy(
			filter === 'resolved' ? desc(market.resolvedAt) : desc(market.volume),
			desc(market.createdAt)
		)
		.all()
		.map((m) => ({ ...m, chance: 50 }));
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

	const id = slugify(question);
	db.insert(market)
		.values({
			id,
			question,
			rules,
			creatorId: input.creatorId,
			closesAt: input.closesAt,
			createdAt: now
		})
		.run();
	return id;
}

export function getMarketPage(db: Db, id: string) {
	const row = db
		.select({ market, creatorName: user.name })
		.from(market)
		.innerJoin(user, eq(user.id, market.creatorId))
		.where(eq(market.id, id))
		.get();
	if (!row) return null;
	return { market: row.market, creatorName: row.creatorName, chance: 50 };
}
