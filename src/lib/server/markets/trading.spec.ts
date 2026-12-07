import { buyCost, maxSubsidy, sellValue } from '#lib/amm.ts';
import { DEFAULT_SETTINGS as settings } from '#lib/config.ts';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getProfile } from '../accounts.ts';
import { market, trade } from '../db/market.schema.ts';
import { addUser, testDb, totalCredits } from '../test-db.ts';
import { getPosition, placeTrade, settleMarket } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const closesAt = new Date('2026-01-02T00:00:00Z');
const afterClose = new Date('2026-01-02T01:00:00Z');
const fresh = { yes: 0, no: 0, liquidity: 25 };

let db: ReturnType<typeof testDb>;
let alice: string, bob: string;

const balance = (id: string) => getProfile(db, id).balance;
const held = (id: string, outcome: 'yes' | 'no') => getPosition(db, 'm', id, outcome);
const pool = () => db.select().from(market).where(eq(market.id, 'm')).get()!;
const trade_ = (userId: string, outcome: 'yes' | 'no', side: 'buy' | 'sell', shares: number) =>
	placeTrade(db, { marketId: 'm', userId, outcome, side, shares }, t0);

beforeEach(() => {
	db = testDb();
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
	db.insert(market)
		.values({ id: 'm', question: 'Q?', rules: '', creatorId: alice, closesAt, createdAt: t0 })
		.run();
});

describe('trading', () => {
	it('buys shares from the market at the quoted price', () => {
		const result = trade_(alice, 'yes', 'buy', 10);
		expect(result).toEqual({ side: 'buy', shares: 10, credits: buyCost(fresh, 'yes', 10) });
		expect(balance(alice)).toBe(settings.startingBalance - result.credits);
		expect(held(alice, 'yes')).toMatchObject({ shares: 10, cost: result.credits });
		expect(pool()).toMatchObject({ yesShares: 10, noShares: 0, volume: result.credits });
	});

	it('records each trade with the price after it', () => {
		trade_(alice, 'yes', 'buy', 10);
		trade_(bob, 'no', 'buy', 10);
		const prices = db
			.select()
			.from(trade)
			.all()
			.map((t) => t.yesPrice);
		expect(prices[0]).toBeCloseTo(59.87, 2);
		expect(prices[1]).toBe(50);
	});

	it('buys as many shares as a credit amount covers', () => {
		const result = placeTrade(
			db,
			{ marketId: 'm', userId: alice, outcome: 'yes', side: 'buy', amount: 560 },
			t0
		);
		expect(result).toEqual({ side: 'buy', shares: 10, credits: 550 });
		expect(balance(alice)).toBe(settings.startingBalance - 550);
		expect(() =>
			placeTrade(db, { marketId: 'm', userId: bob, outcome: 'yes', side: 'buy', amount: 30 }, t0)
		).toThrow('not enough to buy a single share');
		expect(() =>
			placeTrade(db, { marketId: 'm', userId: bob, outcome: 'yes', side: 'buy', amount: 1001 }, t0)
		).toThrow('Not enough credits');
	});

	it('moves the price for the next buyer', () => {
		const first = trade_(alice, 'yes', 'buy', 5).credits;
		const second = trade_(bob, 'yes', 'buy', 5).credits;
		expect(second).toBeGreaterThan(first);
	});

	it('sells shares back and keeps the cost basis in proportion', () => {
		const { credits: paid } = trade_(alice, 'yes', 'buy', 10);
		const { credits: got } = trade_(alice, 'yes', 'sell', 4);
		expect(got).toBe(sellValue({ ...fresh, yes: 10 }, 'yes', 4));
		expect(held(alice, 'yes')).toMatchObject({ shares: 6, cost: paid - Math.round(paid * 0.4) });
		expect(balance(alice)).toBe(settings.startingBalance - paid + got);
		expect(pool().yesShares).toBe(6);
	});

	it('never lets a round trip make money', () => {
		trade_(alice, 'yes', 'buy', 10);
		trade_(alice, 'yes', 'sell', 10);
		expect(balance(alice)).toBeLessThanOrEqual(settings.startingBalance);
		expect(balance(alice)).toBeGreaterThanOrEqual(settings.startingBalance - 1);
	});

	it('rejects selling more than you hold and buying more than you can afford', () => {
		trade_(alice, 'yes', 'buy', 3);
		expect(() => trade_(alice, 'yes', 'sell', 4)).toThrow('Not enough shares');
		expect(() => trade_(alice, 'no', 'sell', 1)).toThrow('Not enough shares');
		expect(() => trade_(bob, 'yes', 'buy', 40)).toThrow('Not enough credits');
	});

	it('rejects bad input and trading after close', () => {
		expect(() => trade_(alice, 'yes', 'buy', 0)).toThrow('whole number');
		expect(() => trade_(alice, 'yes', 'buy', 1.5)).toThrow('whole number');
		expect(() =>
			placeTrade(
				db,
				{ marketId: 'm', userId: alice, outcome: 'yes', side: 'buy', shares: 1 },
				afterClose
			)
		).toThrow('closed');
	});

	it('pays winners and loses at most the subsidy', () => {
		trade_(alice, 'yes', 'buy', 15);
		trade_(bob, 'no', 'buy', 5);
		trade_(bob, 'yes', 'buy', 3);
		settleMarket(db, 'm', 'yes', t0);
		expect(pool().status).toBe('resolved');
		const created = totalCredits(db) - 2 * settings.startingBalance;
		expect(created).toBeLessThanOrEqual(maxSubsidy(25));
	});
});
