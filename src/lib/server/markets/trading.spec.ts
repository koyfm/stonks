import { DEFAULT_SETTINGS as settings } from '#lib/config.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { getProfile, UserError } from '../accounts.ts';
import { market } from '../db/market.schema.ts';
import { addUser, testDb, totalCredits } from '../test-db.ts';
import { availableShares, cancelOrder, getPosition, placeOrder } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const closesAt = new Date('2026-01-02T00:00:00Z');
const afterClose = new Date('2026-01-02T01:00:00Z');

let db: ReturnType<typeof testDb>;
let alice: string, bob: string, carol: string;

const balance = (id: string) => getProfile(db, id).balance;
const shares = (id: string, outcome: 'yes' | 'no') => getPosition(db, 'm', id, outcome).shares;

beforeEach(() => {
	db = testDb();
	addUser(db, 'admin');
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
	carol = addUser(db, 'carol');
	db.insert(market)
		.values({ id: 'm', question: 'Q?', rules: '', creatorId: carol, closesAt, createdAt: t0 })
		.run();
});

describe('trading', () => {
	it('mints shares when YES and NO buyers cross, refunding nothing to the maker', () => {
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 60,
				shares: 10
			},
			t0
		);
		expect(balance(alice)).toBe(settings.startingBalance - 600);

		const result = placeOrder(
			db,
			{
				marketId: 'm',
				userId: bob,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 45,
				shares: 4
			},
			t0
		);
		expect(result).toMatchObject({ filled: 4, credits: 160, resting: 0 });
		expect(balance(bob)).toBe(settings.startingBalance - 160);
		expect(shares(alice, 'yes')).toBe(4);
		expect(shares(bob, 'no')).toBe(4);
		expect(db.select().from(market).get()!.lastPrice).toBe(60);
		expect(totalCredits(db)).toBe(4 * settings.startingBalance);
	});

	it('fills a market buy across price levels', () => {
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 60,
				shares: 5
			},
			t0
		);
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: carol,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 50,
				shares: 5
			},
			t0
		);

		const result = placeOrder(
			db,
			{ marketId: 'm', userId: bob, outcome: 'yes', side: 'buy', type: 'market', shares: 7 },
			t0
		);
		expect(result).toMatchObject({ filled: 7, credits: 200 + 100, resting: 0 });
		expect(balance(bob)).toBe(settings.startingBalance - 300);
		expect(totalCredits(db)).toBe(4 * settings.startingBalance);
	});

	it('rejects a market buy the user cannot afford', () => {
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 10,
				shares: 50
			},
			t0
		);
		const shares = Math.floor(settings.startingBalance / 90) + 1;
		expect(() =>
			placeOrder(
				db,
				{ marketId: 'm', userId: bob, outcome: 'yes', side: 'buy', type: 'market', shares },
				t0
			)
		).toThrow('Not enough credits');
	});

	it('reserves shares in sell orders and merges pairs back into credits', () => {
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 50,
				shares: 10
			},
			t0
		);
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: bob,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 50,
				shares: 10
			},
			t0
		);

		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'sell',
				type: 'limit',
				price: 70,
				shares: 6
			},
			t0
		);
		expect(availableShares(db, 'm', alice, 'yes')).toBe(4);
		expect(() =>
			placeOrder(
				db,
				{ marketId: 'm', userId: alice, outcome: 'yes', side: 'sell', type: 'market', shares: 5 },
				t0
			)
		).toThrow('Not enough shares');

		placeOrder(
			db,
			{ marketId: 'm', userId: bob, outcome: 'no', side: 'sell', type: 'market', shares: 6 },
			t0
		);
		expect(balance(alice)).toBe(settings.startingBalance - 500 + 6 * 70);
		expect(balance(bob)).toBe(settings.startingBalance - 500 + 6 * 30);
		expect(shares(alice, 'yes')).toBe(4);
		expect(totalCredits(db)).toBe(4 * settings.startingBalance);
	});

	it('rejects limit orders that would cross the user’s own orders', () => {
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 50,
				shares: 5
			},
			t0
		);
		expect(() =>
			placeOrder(
				db,
				{
					marketId: 'm',
					userId: alice,
					outcome: 'yes',
					side: 'buy',
					type: 'limit',
					price: 50,
					shares: 5
				},
				t0
			)
		).toThrow('your own orders');
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 49,
				shares: 5
			},
			t0
		);
	});

	it('releases held credits on cancel', () => {
		const { orderId } = placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 30,
				shares: 10
			},
			t0
		);
		cancelOrder(db, alice, orderId);
		expect(balance(alice)).toBe(settings.startingBalance);
		expect(() => cancelOrder(db, alice, orderId)).toThrow(UserError);
	});

	it('rejects bad input and trading after close', () => {
		const base = {
			marketId: 'm',
			userId: alice,
			outcome: 'yes',
			side: 'buy',
			type: 'limit'
		} as const;
		expect(() => placeOrder(db, { ...base, price: 100, shares: 1 }, t0)).toThrow(UserError);
		expect(() => placeOrder(db, { ...base, price: 50, shares: 1.5 }, t0)).toThrow(UserError);
		expect(() => placeOrder(db, { ...base, price: 50, shares: 100 }, t0)).toThrow(
			'Not enough credits'
		);
		expect(() => placeOrder(db, { ...base, price: 50, shares: 1 }, afterClose)).toThrow('closed');
		expect(() => placeOrder(db, { ...base, type: 'market', shares: 10 }, t0)).toThrow(
			'No matching orders'
		);
	});
});
