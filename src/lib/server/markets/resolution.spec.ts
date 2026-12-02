import {
	DISPUTE_WINDOW_MS,
	REPUTATION_GAIN,
	REPUTATION_LOSS,
	RESOLUTION_BOND,
	STARTING_BALANCE,
	STARTING_REPUTATION
} from '#lib/config.ts';
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getProfile, UserError } from '../accounts.ts';
import { market, profile } from '../db/market.schema.ts';
import { addUser, testDb, totalCredits } from '../test-db.ts';
import {
	acceptExpiredProposals,
	decideDispute,
	disputeResolution,
	proposeResolution
} from './resolution.ts';
import { placeOrder } from './trading.ts';

const t0 = new Date('2026-01-01T12:00:00Z');
const closesAt = new Date('2026-01-02T00:00:00Z');
const afterClose = new Date('2026-01-02T01:00:00Z');
const afterWindow = new Date(afterClose.getTime() + DISPUTE_WINDOW_MS);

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
		.values({ id: 'm', question: 'Q?', rules: '', creatorId: carol, closesAt, createdAt: t0 })
		.run();
});

describe('resolution', () => {
	beforeEach(() => {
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
		placeOrder(
			db,
			{
				marketId: 'm',
				userId: bob,
				outcome: 'no',
				side: 'buy',
				type: 'limit',
				price: 40,
				shares: 5
			},
			t0
		);
	});

	it('only allows proposals after close', () => {
		expect(() => proposeResolution(db, { marketId: 'm', userId: bob, outcome: 'yes' }, t0)).toThrow(
			'not closed'
		);
	});

	it('accepts an undisputed proposal after the window and pays winners', () => {
		proposeResolution(db, { marketId: 'm', userId: bob, outcome: 'yes' }, afterClose);
		acceptExpiredProposals(db, new Date(afterWindow.getTime() - 1));
		expect(db.select().from(market).get()!.status).toBe('proposed');

		acceptExpiredProposals(db, afterWindow);
		expect(db.select().from(market).get()).toMatchObject({ status: 'resolved', outcome: 'yes' });
		expect(balance(alice)).toBe(STARTING_BALANCE + 200);
		expect(balance(bob)).toBe(STARTING_BALANCE - 200);
		expect(getProfile(db, bob).reputation).toBe(STARTING_REPUTATION + REPUTATION_GAIN);
		expect(totalCredits(db)).toBe(4 * STARTING_BALANCE);
	});

	it('lets a resolver overturn a wrong proposal, moving bonds and reputation', () => {
		proposeResolution(db, { marketId: 'm', userId: bob, outcome: 'no' }, afterClose);
		expect(() => disputeResolution(db, { marketId: 'm', userId: bob }, afterClose)).toThrow(
			UserError
		);
		disputeResolution(db, { marketId: 'm', userId: alice }, afterClose);

		expect(() =>
			decideDispute(db, { marketId: 'm', userId: carol, outcome: 'yes' }, afterClose)
		).toThrow('not allowed');
		decideDispute(db, { marketId: 'm', userId: admin, outcome: 'yes' }, afterClose);

		expect(balance(alice)).toBe(STARTING_BALANCE + 200 + RESOLUTION_BOND);
		expect(balance(bob)).toBe(STARTING_BALANCE - 200 - RESOLUTION_BOND);
		expect(getProfile(db, bob).reputation).toBe(STARTING_REPUTATION - REPUTATION_LOSS);
		expect(totalCredits(db)).toBe(4 * STARTING_BALANCE);
	});

	it('blocks proposals from users with too little reputation', () => {
		db.update(profile)
			.set({ reputation: 0 })
			.where(sql`${profile.userId} = ${bob}`)
			.run();
		expect(() =>
			proposeResolution(db, { marketId: 'm', userId: bob, outcome: 'yes' }, afterClose)
		).toThrow('reputation');
	});
});
