import { DEFAULT_SETTINGS as settings } from '#lib/config.ts';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getProfile } from '../accounts.ts';
import { audit, ledger, market } from '../db/market.schema.ts';
import { placeOrder } from '../markets/trading.ts';
import { addUser, testDb, totalCredits } from '../test-db.ts';
import { listAudit } from './audit.ts';
import { adjustCredits, afterBan, deletionBlocker, listUsers, setReputation } from './users.ts';

const t0 = new Date('2026-01-01T12:00:00Z');

let db: ReturnType<typeof testDb>;
let admin: string, alice: string, bob: string;

beforeEach(() => {
	db = testDb();
	admin = addUser(db, 'admin');
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
});

const createMarket = (creatorId: string) =>
	db
		.insert(market)
		.values({
			id: 'm',
			question: 'Will it?',
			rules: 'Yes if it does.',
			creatorId,
			closesAt: new Date('2026-01-02T00:00:00Z'),
			createdAt: t0
		})
		.run();

describe('listUsers', () => {
	it('searches by name or email and shows access', () => {
		expect(listUsers(db).map((u) => [u.name, u.isAdmin, u.isResolver, u.canApprove])).toEqual([
			['admin', true, true, true],
			['alice', false, false, false],
			['bob', false, false, false]
		]);
		expect(listUsers(db, 'ALI').map((u) => u.name)).toEqual(['alice']);
	});
});

describe('adjustCredits', () => {
	it('records the change in the ledger and the audit log', () => {
		adjustCredits(db, { actorId: admin, userId: alice, amount: 250 });
		adjustCredits(db, { actorId: admin, userId: alice, amount: -50 });
		expect(getProfile(db, alice).balance).toBe(settings.startingBalance + 200);
		const kinds = db.select().from(ledger).where(eq(ledger.userId, alice)).all();
		expect(kinds.filter((l) => l.kind === 'admin_adjust').map((l) => l.amount)).toEqual([250, -50]);
		expect(listAudit(db, alice).map((a) => a.details)).toEqual([
			{ label: 'Credits', amount: -50, unit: 'credits' },
			{ label: 'Credits', amount: 250, unit: 'credits' }
		]);
	});

	it('cannot go below zero and is admin only', () => {
		expect(() =>
			adjustCredits(db, { actorId: admin, userId: alice, amount: -settings.startingBalance - 1 })
		).toThrow('Not enough credits');
		expect(() => adjustCredits(db, { actorId: alice, userId: bob, amount: 10 })).toThrow(
			'Only admins'
		);
		expect(db.select().from(audit).all()).toEqual([]);
	});
});

describe('setReputation', () => {
	it('sets the value and records the old one', () => {
		setReputation(db, { actorId: admin, userId: alice, reputation: 42 });
		expect(getProfile(db, alice).reputation).toBe(42);
		expect(listAudit(db, alice)[0]).toMatchObject({
			action: 'reputation',
			details: {
				label: 'Reputation',
				from: settings.startingReputation,
				to: 42,
				unit: 'reputation'
			},
			actor: { id: admin }
		});
	});

	it('is admin only', () => {
		expect(() => setReputation(db, { actorId: bob, userId: alice, reputation: 99 })).toThrow(
			'Only admins'
		);
	});
});

describe('afterBan', () => {
	it('releases open orders and records the ban', () => {
		createMarket(bob);
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: alice,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 40,
				shares: 5
			},
			t0
		);
		expect(getProfile(db, alice).balance).toBe(settings.startingBalance - 200);
		afterBan(db, { actorId: admin, userId: alice, reason: 'spam' });
		expect(getProfile(db, alice).balance).toBe(settings.startingBalance);
		expect(totalCredits(db)).toBe(3 * settings.startingBalance);
		expect(listAudit(db, alice)[0]?.details).toEqual({ label: 'Banned', note: 'spam' });
	});
});

describe('deletionBlocker', () => {
	it('allows deleting only accounts without activity', () => {
		expect(deletionBlocker(db, alice)).toBeNull();
		createMarket(alice);
		expect(deletionBlocker(db, alice)).toBe('they have created markets');
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: bob,
				outcome: 'yes',
				side: 'buy',
				type: 'limit',
				price: 40,
				shares: 5
			},
			t0
		);
		expect(deletionBlocker(db, bob)).toBe('they have traded');
	});
});
