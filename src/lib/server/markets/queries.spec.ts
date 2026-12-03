import { beforeEach, describe, expect, it } from 'vitest';
import { market } from '../db/market.schema.ts';
import { addUser, testDb } from '../test-db.ts';
import { priceHistory } from './queries.ts';
import { placeOrder } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const t1 = new Date('2026-01-01T13:00:00Z');
const closesAt = new Date('2026-01-02T00:00:00Z');

let db: ReturnType<typeof testDb>;
let alice: string, bob: string;

const buy = (userId: string, outcome: 'yes' | 'no', price: number, at: Date, shares = 5) =>
	placeOrder(db, { marketId: 'm', userId, outcome, side: 'buy', type: 'limit', price, shares }, at);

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
	it('lists the YES price of each trade in order', () => {
		buy(alice, 'yes', 60, t0);
		buy(bob, 'no', 40, t0);
		buy(alice, 'yes', 70, t1);
		buy(bob, 'no', 30, t1);

		expect(priceHistory(db, ['m']).get('m')).toEqual([
			{ t: t0, price: 60 },
			{ t: t1, price: 70 }
		]);
	});

	it('samples long histories down to the first, last and evenly spaced trades', () => {
		for (let i = 0; i < 10; i++) {
			const at = new Date(t0.getTime() + i * 60_000);
			buy(alice, 'yes', 30 + i, at, 1);
			buy(bob, 'no', 70 - i, at, 1);
		}
		const prices = priceHistory(db, ['m'], 5)
			.get('m')!
			.map((p) => p.price);
		expect(prices.length).toBeLessThanOrEqual(6);
		expect(prices[0]).toBe(30);
		expect(prices.at(-1)).toBe(39);
		expect(prices).toEqual([...prices].sort((a, b) => a - b));
	});

	it('has no entry for markets without trades', () => {
		expect(priceHistory(db, ['m']).get('m')).toBeUndefined();
	});
});
