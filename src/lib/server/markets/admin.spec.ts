import { DEFAULT_SETTINGS as settings } from '#lib/config.ts';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getProfile } from '../accounts.ts';
import { ledger, market, order, position } from '../db/market.schema.ts';
import { addUser, testDb } from '../test-db.ts';
import { cancelMarket, deleteMarket } from './admin.ts';
import { proposeResolution } from './resolution.ts';
import { placeOrder } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const afterClose = new Date('2026-01-02T01:00:00Z');

let db: ReturnType<typeof testDb>;
let admin: string, alice: string, bob: string, carol: string;
const balance = (id: string) => getProfile(db, id).balance;

beforeEach(() => {
	db = testDb();
	admin = addUser(db, 'admin');
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
	carol = addUser(db, 'carol');
	db.insert(market)
		.values({
			id: 'm',
			question: 'Will it?',
			rules: 'Yes if it does.',
			creatorId: alice,
			closesAt: new Date('2026-01-02T00:00:00Z'),
			createdAt: t0
		})
		.run();
	const { role } = getProfile(db, admin);
	expect(role).toBe('admin');
	const limit = (userId: string, outcome: 'yes' | 'no', price: number, shares: number) =>
		placeOrder(
			db,
			{ marketId: 'm', userId, outcome, side: 'buy', type: 'limit', price, shares },
			t0
		);
	limit(alice, 'yes', 60, 10);
	limit(bob, 'no', 40, 4);
	limit(carol, 'no', 30, 5);
});

describe('cancelMarket', () => {
	it('refunds holdings, open orders and bonds', () => {
		const start = Object.fromEntries([alice, bob, carol].map((u) => [u, 1000]));
		proposeResolution(db, { marketId: 'm', userId: carol, outcome: 'no' }, afterClose);
		cancelMarket(db, { marketId: 'm', userId: admin }, afterClose);

		for (const u of [alice, bob, carol]) expect(balance(u)).toBe(start[u]);
		expect(db.select().from(position).all()).toEqual([]);
		expect(db.select().from(order).where(eq(order.status, 'open')).all()).toEqual([]);
		expect(db.select().from(market).get()?.status).toBe('cancelled');
		expect(db.select().from(ledger).where(eq(ledger.userId, carol)).all().at(-1)?.amount).toBe(
			settings.resolutionBond
		);
	});

	it('is admin only and cannot cancel twice', () => {
		expect(() => cancelMarket(db, { marketId: 'm', userId: alice }, t0)).toThrow('Only admins');
		cancelMarket(db, { marketId: 'm', userId: admin }, t0);
		expect(() => cancelMarket(db, { marketId: 'm', userId: admin }, t0)).toThrow('unresolved');
	});
});

describe('deleteMarket', () => {
	it('refunds everyone and removes the market', () => {
		deleteMarket(db, { marketId: 'm', userId: admin });
		for (const u of [alice, bob, carol]) expect(balance(u)).toBe(1000);
		expect(db.select().from(market).all()).toEqual([]);
		expect(db.select().from(order).all()).toEqual([]);
	});
});
