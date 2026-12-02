import { DISPUTE_WINDOW_MS } from '#lib/config.ts';
import { hashPassword } from 'better-auth/crypto';
import { eq, like } from 'drizzle-orm';
import { adjustBalance, createProfile } from './accounts.ts';
import { account, user } from './db/auth.schema.ts';
import { profile, type Role } from './db/market.schema.ts';
import type { Db } from './db/types.ts';
import { createMarket } from './markets/queries.ts';
import {
	acceptExpiredProposals,
	decideDispute,
	disputeResolution,
	proposeResolution
} from './markets/resolution.ts';
import { placeOrder } from './markets/trading.ts';

export const SEED_DOMAIN = 'stonks.test';
export const SEED_PASSWORD = 'password123';
const SEED_BONUS = 4000;

const people = [
	{ name: 'Alice', role: 'admin' },
	{ name: 'Bob', role: 'resolver' },
	{ name: 'Carol', role: 'user' },
	{ name: 'Dan', role: 'user' }
] as const satisfies { name: string; role: Role }[];

export const seedEmail = (name: string) => `${name.toLowerCase()}@${SEED_DOMAIN}`;

export const listSeedUsers = (db: Db) =>
	db
		.select({ name: user.name, email: user.email })
		.from(user)
		.where(like(user.email, `%@${SEED_DOMAIN}`))
		.orderBy(user.name)
		.all();

function addUser(db: Db, name: string, role: Role, password: string) {
	const id = crypto.randomUUID();
	db.insert(user)
		.values({ id, name, email: seedEmail(name) })
		.run();
	db.insert(account)
		.values({
			id: crypto.randomUUID(),
			accountId: id,
			providerId: 'credential',
			userId: id,
			password
		})
		.run();
	createProfile(db, id);
	adjustBalance(db, id, SEED_BONUS, 'signup');
	db.update(profile).set({ role }).where(eq(profile.userId, id)).run();
	return id;
}

export async function seed(db: Db, now = new Date()) {
	if (listSeedUsers(db).length > 0) return false;
	const password = await hashPassword(SEED_PASSWORD);
	db.transaction((tx) => seedData(tx, password, now), { behavior: 'immediate' });
	return true;
}

function seedData(db: Db, password: string, now: Date) {
	const ids = {} as Record<(typeof people)[number]['name'], string>;
	for (const p of people) ids[p.name] = addUser(db, p.name, p.role, password);

	const hours = (n: number) => new Date(now.getTime() + n * 3_600_000);
	const days = (n: number) => hours(n * 24);
	const market = (creator: string, question: string, closesAt: Date, createdAt = days(-7)) =>
		createMarket(
			db,
			{
				creatorId: creator,
				question,
				rules:
					'Resolves Yes if this happens before trading closes, as agreed in the group chat. Otherwise No.',
				closesAt
			},
			createdAt
		);
	const limit = (
		marketId: string,
		userId: string,
		outcome: 'yes' | 'no',
		price: number,
		shares: number,
		at: Date
	) => placeOrder(db, { marketId, userId, outcome, side: 'buy', type: 'limit', price, shares }, at);
	const buy = (marketId: string, userId: string, outcome: 'yes' | 'no', amount: number, at: Date) =>
		placeOrder(db, { marketId, userId, outcome, side: 'buy', type: 'market', amount }, at);
	const players = [ids.Alice, ids.Bob, ids.Carol, ids.Dan];
	const history = (marketId: string, prices: number[], from: Date, to: Date) =>
		prices.forEach((price, i) => {
			const at = new Date(from.getTime() + ((to.getTime() - from.getTime()) * i) / prices.length);
			const maker = players[i % 4]!;
			const taker = players[(i + 1 + (i % 3)) % 4]!;
			const shares = 1 + ((i * 7) % 5);
			if (i % 2) {
				limit(marketId, maker, 'no', 100 - price, shares, at);
				buy(marketId, taker, 'yes', shares * price, at);
			} else {
				limit(marketId, maker, 'yes', price, shares, at);
				buy(marketId, taker, 'no', shares * (100 - price), at);
			}
		});

	const resolved = market(ids.Alice, 'Will the office get a new coffee machine?', days(-3));
	limit(resolved, ids.Carol, 'yes', 60, 5, days(-6));
	buy(resolved, ids.Dan, 'no', 160, days(-5));
	proposeResolution(db, { marketId: resolved, userId: ids.Carol, outcome: 'yes' }, days(-2));
	acceptExpiredProposals(db, new Date(days(-2).getTime() + DISPUTE_WINDOW_MS));

	const overturned = market(
		ids.Carol,
		'Will the team ship v2 before the end of the quarter?',
		days(-2)
	);
	limit(overturned, ids.Alice, 'yes', 30, 5, days(-6));
	buy(overturned, ids.Dan, 'no', 140, days(-5));
	proposeResolution(db, { marketId: overturned, userId: ids.Dan, outcome: 'yes' }, days(-1));
	disputeResolution(db, { marketId: overturned, userId: ids.Alice }, hours(-23));
	decideDispute(db, { marketId: overturned, userId: ids.Bob, outcome: 'no' }, hours(-22));

	const disputed = market(ids.Alice, 'Will it rain at the BBQ on Saturday?', hours(-6));
	limit(disputed, ids.Carol, 'yes', 45, 6, days(-3));
	buy(disputed, ids.Dan, 'no', 275, days(-2));
	proposeResolution(db, { marketId: disputed, userId: ids.Carol, outcome: 'yes' }, hours(-1));
	disputeResolution(db, { marketId: disputed, userId: ids.Dan }, hours(-0.5));

	const proposed = market(ids.Dan, 'Will Dana finish the marathon?', hours(-3));
	limit(proposed, ids.Alice, 'yes', 70, 4, days(-4));
	buy(proposed, ids.Carol, 'no', 120, days(-3));
	proposeResolution(db, { marketId: proposed, userId: ids.Alice, outcome: 'yes' }, hours(-0.5));

	market(ids.Carol, 'Will the book club finish the novel this month?', hours(-1));

	const snow = market(ids.Alice, 'Will it snow before spring?', days(60));
	history(snow, [22, 25, 20, 18, 21, 15, 17, 14, 12, 13, 11, 10], days(-6.9), days(-6));
	limit(snow, ids.Alice, 'yes', 8, 20, days(-6));
	limit(snow, ids.Bob, 'no', 85, 6, days(-5));
	buy(snow, ids.Carol, 'yes', 60, days(-4));
	limit(snow, ids.Dan, 'yes', 10, 10, days(-3));
	limit(snow, ids.Carol, 'no', 88, 3, days(-2));

	const btc = market(ids.Bob, 'Will Bitcoin hit 200k in 2027?', days(400));
	history(btc, [40, 42, 45, 43, 38, 36, 39, 35, 37, 34, 33, 31, 32, 30], days(-6.9), days(-6));
	limit(btc, ids.Bob, 'yes', 30, 10, days(-6));
	limit(btc, ids.Carol, 'no', 62, 4, days(-5));
	buy(btc, ids.Dan, 'yes', 200, days(-4));
	limit(btc, ids.Alice, 'yes', 33, 5, days(-1));

	const gym = market(ids.Dan, 'Will Carol go to the gym 10 times this month?', days(20));
	history(gym, [60, 58, 62, 55, 52, 54, 50], days(-6.9), days(-6));
	limit(gym, ids.Alice, 'yes', 55, 2, days(-2));
	limit(gym, ids.Bob, 'no', 50, 2, days(-1));

	market(ids.Bob, 'Will the new intern survive their first week?', days(5));
}
