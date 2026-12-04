import { and, asc, count, eq } from 'drizzle-orm';
import { getProfile, UserError } from '../accounts.ts';
import { record } from '../admin/audit.ts';
import { user } from '../db/auth.schema.ts';
import { market } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';

const unpublished = new Set(['pending', 'rejected']);

export const canView = (
	m: { status: string; creatorId: string },
	viewer: { id: string; canApprove: boolean } | null
) => !unpublished.has(m.status) || viewer?.id === m.creatorId || Boolean(viewer?.canApprove);

export const listPendingMarkets = (db: Db) =>
	db
		.select({
			id: market.id,
			question: market.question,
			createdAt: market.createdAt,
			closesAt: market.closesAt,
			creatorName: user.name
		})
		.from(market)
		.innerJoin(user, eq(user.id, market.creatorId))
		.where(eq(market.status, 'pending'))
		.orderBy(asc(market.createdAt))
		.all();

export const countPendingMarkets = (db: Db) =>
	db.select({ total: count() }).from(market).where(eq(market.status, 'pending')).get()?.total ?? 0;

function reviewMarket(
	db: Db,
	input: { marketId: string; userId: string; reason?: string },
	decision: 'approve' | 'reject',
	now: Date
) {
	db.transaction(
		(tx) => {
			if (!getProfile(tx, input.userId).canApprove)
				throw new UserError('Only approvers can review markets');
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!m) throw new UserError('Market not found');
			const reviewed = tx
				.update(market)
				.set({
					status: decision === 'approve' ? 'open' : 'rejected',
					reviewerId: input.userId,
					reviewedAt: now,
					rejectionReason: decision === 'reject' ? input.reason || null : null
				})
				.where(and(eq(market.id, m.id), eq(market.status, 'pending')))
				.run();
			if (reviewed.changes === 0) throw new UserError('This market is not awaiting approval');
			record(tx, {
				actorId: input.userId,
				targetId: m.creatorId,
				action: decision === 'approve' ? 'approve_market' : 'reject_market',
				details: {
					label: decision === 'approve' ? 'Approved market' : 'Rejected market',
					note:
						decision === 'reject' && input.reason ? `${m.question}: ${input.reason}` : m.question
				}
			});
		},
		{ behavior: 'immediate' }
	);
}

export const approveMarket = (db: Db, input: { marketId: string; userId: string }, now: Date) =>
	reviewMarket(db, input, 'approve', now);

export const rejectMarket = (
	db: Db,
	input: { marketId: string; userId: string; reason: string },
	now: Date
) => reviewMarket(db, input, 'reject', now);
