import { DEFAULT_SETTINGS } from '#lib/config.ts';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { listAudit } from '../admin/audit.ts';
import { user } from '../db/auth.schema.ts';
import { market } from '../db/market.schema.ts';
import { updateSettings } from '../settings.ts';
import { addUser, testDb } from '../test-db.ts';
import { createMarket, listMarkets } from './queries.ts';
import { approveMarket, canView, countPendingMarkets, rejectMarket } from './review.ts';
import { placeOrder } from './trading.ts';

const now = new Date('2026-01-01T12:00:00Z');
const closesAt = new Date('2026-02-01T00:00:00Z');

let db: ReturnType<typeof testDb>;
let admin: string, alice: string, approver: string;

const create = (creatorId: string) =>
	createMarket(db, { creatorId, question: 'Will it happen?', rules: 'Yes if so.', closesAt }, now);
const status = (id: string) =>
	db.select({ status: market.status }).from(market).where(eq(market.id, id)).get()?.status;

beforeEach(() => {
	db = testDb();
	admin = addUser(db, 'admin');
	alice = addUser(db, 'alice');
	approver = addUser(db, 'approver');
	db.update(user).set({ role: 'approver' }).where(eq(user.id, approver)).run();
});

const requireApproval = () =>
	updateSettings(db, admin, { ...DEFAULT_SETTINGS, requireMarketApproval: true });

describe('market approval', () => {
	it('publishes markets right away when approval is off', () => {
		expect(status(create(alice))).toBe('open');
	});

	it('holds markets until an approver approves them', () => {
		requireApproval();
		const id = create(alice);
		expect(status(id)).toBe('pending');
		expect(countPendingMarkets(db)).toBe(1);
		expect(listMarkets(db, 'active').map((m) => m.id)).toEqual([]);
		expect(listMarkets(db, 'active', alice).map((m) => m.id)).toEqual([id]);
		expect(() =>
			placeOrder(
				db,
				{ marketId: id, userId: alice, outcome: 'yes', side: 'buy', type: 'market', amount: 10 },
				now
			)
		).toThrow('Trading has closed');

		expect(() => approveMarket(db, { marketId: id, userId: alice }, now)).toThrow(
			'Only approvers can review markets'
		);
		approveMarket(db, { marketId: id, userId: approver }, now);
		expect(status(id)).toBe('open');
		expect(countPendingMarkets(db)).toBe(0);
		expect(listAudit(db)[0]?.details).toEqual({
			label: 'Approved market',
			note: 'Will it happen?'
		});
		expect(() => approveMarket(db, { marketId: id, userId: approver }, now)).toThrow(
			'This market is not awaiting approval'
		);
	});

	it('records the reason for a rejection', () => {
		requireApproval();
		const id = create(alice);
		rejectMarket(db, { marketId: id, userId: admin, reason: 'Duplicate' }, now);
		const m = db.select().from(market).where(eq(market.id, id)).get()!;
		expect(m).toMatchObject({
			status: 'rejected',
			rejectionReason: 'Duplicate',
			reviewerId: admin
		});
		expect(listMarkets(db, 'resolved').map((m) => m.id)).toEqual([]);
		expect(listMarkets(db, 'resolved', alice).map((m) => m.id)).toEqual([id]);
	});

	it('publishes markets by approvers and admins right away', () => {
		requireApproval();
		expect(status(create(approver))).toBe('open');
		expect(status(create(admin))).toBe('open');
	});

	it('shows unpublished markets only to their creator and approvers', () => {
		const pending = { status: 'pending', creatorId: alice };
		expect(canView(pending, null)).toBe(false);
		expect(canView(pending, { id: 'bob', canApprove: false })).toBe(false);
		expect(canView(pending, { id: alice, canApprove: false })).toBe(true);
		expect(canView(pending, { id: 'bob', canApprove: true })).toBe(true);
		expect(canView({ status: 'open', creatorId: alice }, null)).toBe(true);
	});
});
