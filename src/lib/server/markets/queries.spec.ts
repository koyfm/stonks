import { beforeEach, describe, expect, it } from 'vitest';
import { market } from '../db/market.schema.ts';
import { addUser, testDb } from '../test-db.ts';
import { priceHistory } from './queries.ts';
import { placeTrade } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const t1 = new Date('2026-01-01T13:00:00Z');
const closesAt = new Date('2026-01-02T00:00:00Z');

let db: ReturnType<typeof testDb>;
let alice: string, bob: string;

const buy = (userId: string, outcome: 'yes' | 'no', at: Date, shares = 5) =>
	placeTrade(db, { marketId: 'm', userId, outcome, side: 'buy', shares }, at);

beforeEach(() => {
	db = testDb();
	addUser(db, 'admin');
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
	db.insert(market)
		.values({ id: 'm', question: 'Q?', rules: '', creatorId: alice, closesAt, createdAt: t0 })
		.run();
});

describe('priceHistory', () => {
	it('lists the YES price after each trade in order', () => {
		buy(alice, 'yes', t0, 10);
		buy(bob, 'no', t1, 10);

		const points = priceHistory(db, ['m']).get('m')!;
		expect(points.map((p) => p.t)).toEqual([t0, t1]);
		expect(points[0]!.price).toBeCloseTo(59.87, 2);
		expect(points[1]!.price).toBe(50);
	});

	it('samples long histories down to the first, last and evenly spaced trades', () => {
		for (let i = 0; i < 10; i++) buy(alice, 'yes', new Date(t0.getTime() + i * 60_000), 1);
		const all = priceHistory(db, ['m'])
			.get('m')!
			.map((p) => p.price);
		const prices = priceHistory(db, ['m'], 5)
			.get('m')!
			.map((p) => p.price);
		expect(prices.length).toBeLessThanOrEqual(6);
		expect(prices[0]).toBe(all[0]);
		expect(prices.at(-1)).toBe(all.at(-1));
		expect(prices).toEqual([...prices].sort((a, b) => a - b));
	});

	it('has no entry for markets without trades', () => {
		expect(priceHistory(db, ['m']).get('m')).toBeUndefined();
	});
});
