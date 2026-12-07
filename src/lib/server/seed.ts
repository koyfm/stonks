import { DEFAULT_SETTINGS } from '#lib/config.ts';
import { hashPassword } from 'better-auth/crypto';
import { eq, like } from 'drizzle-orm';
import { adjustBalance, createProfile, getProfile } from './accounts.ts';
import { account, user } from './db/auth.schema.ts';
import { market as marketTable, profile } from './db/market.schema.ts';
import type { Db } from './db/types.ts';
import { createMarket } from './markets/queries.ts';
import {
	acceptExpiredProposals,
	decideDispute,
	disputeResolution,
	proposeResolution
} from './markets/resolution.ts';
import { placeTrade } from './markets/trading.ts';

export const SEED_DOMAIN = 'stonks.test';
export const SEED_PASSWORD = 'password123';
const SEED_BONUS = 4000;

const people = [
	{ name: 'Alice', role: 'admin' },
	{ name: 'Bob', role: 'resolver,approver' },
	{ name: 'Carol', role: 'user' },
	{ name: 'Dan', role: 'user' }
] as const;

const seedEmail = (name: string) => `${name.toLowerCase()}@${SEED_DOMAIN}`;

export const listSeedUsers = (db: Db) =>
	db
		.select({ name: user.name, email: user.email })
		.from(user)
		.where(like(user.email, `%@${SEED_DOMAIN}`))
		.orderBy(user.name)
		.all();

function addUser(db: Db, name: string, role: string, password: string) {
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
	db.update(user).set({ role }).where(eq(user.id, id)).run();
	return id;
}

type SeedIds = Record<(typeof people)[number]['name'], string>;

function existingSeedUsers(db: Db) {
	const ids = {} as SeedIds;
	for (const p of people) {
		const found = db
			.select()
			.from(user)
			.where(eq(user.email, seedEmail(p.name)))
			.get();
		if (!found) return null;
		ids[p.name] = found.id;
		const target = DEFAULT_SETTINGS.startingBalance + SEED_BONUS;
		const { balance } = getProfile(db, found.id);
		if (balance < target) adjustBalance(db, found.id, target - balance, 'admin_adjust');
		db.update(profile)
			.set({ reputation: DEFAULT_SETTINGS.startingReputation })
			.where(eq(profile.userId, found.id))
			.run();
	}
	return ids;
}

export async function seed(db: Db, now = new Date()) {
	if (listSeedUsers(db).length > 0) {
		if (db.select({ id: marketTable.id }).from(marketTable).get()) return false;
		return db.transaction(
			(tx) => {
				const ids = existingSeedUsers(tx);
				if (ids) seedMarkets(tx, ids, now);
				return Boolean(ids);
			},
			{ behavior: 'immediate' }
		);
	}
	const password = await hashPassword(SEED_PASSWORD);
	db.transaction(
		(tx) => {
			const ids = {} as SeedIds;
			for (const p of people) ids[p.name] = addUser(tx, p.name, p.role, password);
			seedMarkets(tx, ids, now);
		},
		{ behavior: 'immediate' }
	);
	return true;
}

function seedMarkets(db: Db, ids: SeedIds, now: Date) {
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
	const buy = (marketId: string, userId: string, outcome: 'yes' | 'no', shares: number, at: Date) =>
		placeTrade(db, { marketId, userId, outcome, side: 'buy', shares }, at);
	const sell = (
		marketId: string,
		userId: string,
		outcome: 'yes' | 'no',
		shares: number,
		at: Date
	) => placeTrade(db, { marketId, userId, outcome, side: 'sell', shares }, at);
	const players = [ids.Alice, ids.Bob, ids.Carol, ids.Dan];
	const history = (marketId: string, prices: number[], from: Date, to: Date) =>
		prices.forEach((price, i) => {
			const at = new Date(from.getTime() + ((to.getTime() - from.getTime()) * i) / prices.length);
			const m = db.select().from(marketTable).where(eq(marketTable.id, marketId)).get()!;
			const target = Math.round(m.liquidity * Math.log(price / (100 - price)));
			const gap = target - (m.yesShares - m.noShares);
			if (gap) buy(marketId, players[i % 4]!, gap > 0 ? 'yes' : 'no', Math.abs(gap), at);
		});

	const resolved = market(ids.Alice, 'Will the office get a new coffee machine?', days(-3));
	buy(resolved, ids.Carol, 'yes', 8, days(-6));
	buy(resolved, ids.Dan, 'no', 4, days(-5));
	proposeResolution(db, { marketId: resolved, userId: ids.Carol, outcome: 'yes' }, days(-2));
	acceptExpiredProposals(db, hours(-48 + DEFAULT_SETTINGS.disputeWindowHours));

	const overturned = market(
		ids.Carol,
		'Will the team ship v2 before the end of the quarter?',
		days(-2)
	);
	buy(overturned, ids.Alice, 'yes', 5, days(-6));
	buy(overturned, ids.Dan, 'no', 9, days(-5));
	proposeResolution(db, { marketId: overturned, userId: ids.Dan, outcome: 'yes' }, days(-1));
	disputeResolution(db, { marketId: overturned, userId: ids.Alice }, hours(-23));
	decideDispute(db, { marketId: overturned, userId: ids.Bob, outcome: 'no' }, hours(-22));

	const disputed = market(ids.Alice, 'Will it rain at the BBQ on Saturday?', hours(-6));
	buy(disputed, ids.Carol, 'yes', 6, days(-3));
	buy(disputed, ids.Dan, 'no', 5, days(-2));
	proposeResolution(db, { marketId: disputed, userId: ids.Carol, outcome: 'yes' }, hours(-1));
	disputeResolution(db, { marketId: disputed, userId: ids.Dan }, hours(-0.5));

	const proposed = market(ids.Dan, 'Will Dana finish the marathon?', hours(-3));
	buy(proposed, ids.Alice, 'yes', 12, days(-4));
	buy(proposed, ids.Carol, 'no', 4, days(-3));
	proposeResolution(db, { marketId: proposed, userId: ids.Alice, outcome: 'yes' }, hours(-0.5));

	market(ids.Carol, 'Will the book club finish the novel this month?', hours(-1));

	const snow = market(ids.Alice, 'Will it snow before spring?', days(60));
	history(snow, [45, 42, 44, 40, 38, 41, 36, 35, 33, 34, 31, 30], days(-6.9), days(-6));
	buy(snow, ids.Carol, 'yes', 4, days(-4));
	sell(snow, ids.Carol, 'yes', 2, days(-2));

	const btc = market(ids.Bob, 'Will Bitcoin hit 200k in 2027?', days(400));
	history(btc, [50, 52, 55, 53, 48, 46, 49, 45, 47, 44, 43, 41, 42, 40], days(-6.9), days(-6));
	buy(btc, ids.Dan, 'yes', 4, days(-4));
	buy(btc, ids.Alice, 'no', 6, days(-1));

	const gym = market(ids.Dan, 'Will Carol go to the gym 10 times this month?', days(20));
	history(gym, [52, 50, 55, 58, 54, 56, 60], days(-6.9), days(-6));
	buy(gym, ids.Alice, 'yes', 2, days(-2));

	market(ids.Bob, 'Will the new intern survive their first week?', days(5));
}
