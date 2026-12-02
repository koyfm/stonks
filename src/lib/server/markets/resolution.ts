import { and, eq, sql } from 'drizzle-orm';
import { adjustBalance, adjustReputation, getProfile, UserError } from '../accounts.ts';
import { market, resolution, type Outcome } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';
import { getSettings } from '../settings.ts';
import { settleMarket } from './trading.ts';

export const disputeDeadline = (r: { proposedAt: Date; disputeWindowHours: number }) =>
	new Date(r.proposedAt.getTime() + r.disputeWindowHours * 3_600_000);

function requireReputation(db: Db, userId: string, action: string) {
	const { minReputationToResolve } = getSettings(db);
	if (getProfile(db, userId).reputation < minReputationToResolve)
		throw new UserError(
			`You need at least ${minReputationToResolve} reputation to ${action}. Reputation is lost by proposing or disputing incorrectly.`
		);
}

export function proposeResolution(
	db: Db,
	input: { marketId: string; userId: string; outcome: Outcome },
	now: Date
) {
	db.transaction(
		(tx) => {
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!m) throw new UserError('Market not found');
			if (m.status !== 'open') throw new UserError('A resolution has already been proposed');
			if (now < m.closesAt) throw new UserError('The market has not closed yet');
			requireReputation(tx, input.userId, 'propose a resolution');

			const settings = getSettings(tx);
			adjustBalance(tx, input.userId, -settings.resolutionBond, 'bond_hold', m.id);
			tx.insert(resolution)
				.values({
					marketId: m.id,
					outcome: input.outcome,
					proposerId: input.userId,
					proposedAt: now,
					bond: settings.resolutionBond,
					disputeWindowHours: settings.disputeWindowHours
				})
				.run();
			tx.update(market).set({ status: 'proposed' }).where(eq(market.id, m.id)).run();
		},
		{ behavior: 'immediate' }
	);
}

export function disputeResolution(db: Db, input: { marketId: string; userId: string }, now: Date) {
	db.transaction(
		(tx) => {
			const r = tx.select().from(resolution).where(eq(resolution.marketId, input.marketId)).get();
			if (!r || r.status !== 'pending') throw new UserError('There is no proposal to dispute');
			if (now >= disputeDeadline(r)) throw new UserError('The dispute window has ended');
			if (r.proposerId === input.userId)
				throw new UserError('You cannot dispute your own proposal');
			requireReputation(tx, input.userId, 'dispute');

			adjustBalance(tx, input.userId, -r.bond, 'bond_hold', r.marketId);
			tx.update(resolution)
				.set({ status: 'disputed', disputerId: input.userId, disputedAt: now })
				.where(eq(resolution.marketId, r.marketId))
				.run();
			tx.update(market).set({ status: 'disputed' }).where(eq(market.id, r.marketId)).run();
		},
		{ behavior: 'immediate' }
	);
}

export function acceptExpiredProposals(db: Db, now: Date) {
	const due = db
		.select()
		.from(resolution)
		.where(
			and(
				eq(resolution.status, 'pending'),
				sql`${resolution.proposedAt} + ${resolution.disputeWindowHours} * 3600000 <= ${now.getTime()}`
			)
		)
		.all();

	for (const r of due) {
		db.transaction(
			(tx) => {
				const accepted = tx
					.update(resolution)
					.set({ status: 'accepted', decidedAt: now })
					.where(and(eq(resolution.marketId, r.marketId), eq(resolution.status, 'pending')))
					.run();
				if (accepted.changes === 0) return;
				adjustBalance(tx, r.proposerId, r.bond, 'bond_return', r.marketId);
				adjustReputation(tx, r.proposerId, getSettings(tx).reputationGain);
				settleMarket(tx, r.marketId, r.outcome, now);
			},
			{ behavior: 'immediate' }
		);
	}
}

export const canDecide = (
	role: string,
	userId: string,
	r: { proposerId: string; disputerId: string | null },
	m: { creatorId: string }
) =>
	(role === 'resolver' || role === 'admin') &&
	userId !== r.proposerId &&
	userId !== r.disputerId &&
	userId !== m.creatorId;

export function decideDispute(
	db: Db,
	input: { marketId: string; userId: string; outcome: Outcome },
	now: Date
) {
	db.transaction(
		(tx) => {
			const r = tx.select().from(resolution).where(eq(resolution.marketId, input.marketId)).get();
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!r || !m || r.status !== 'disputed' || !r.disputerId)
				throw new UserError('There is no dispute to decide');
			if (!canDecide(getProfile(tx, input.userId).role, input.userId, r, m))
				throw new UserError('You are not allowed to decide this dispute');

			const upheld = input.outcome === r.outcome;
			const [winner, loser] = upheld ? [r.proposerId, r.disputerId] : [r.disputerId, r.proposerId];
			const settings = getSettings(tx);
			adjustBalance(tx, winner, r.bond, 'bond_return', m.id);
			adjustBalance(tx, winner, r.bond, 'bond_reward', m.id);
			adjustReputation(tx, winner, settings.reputationGain);
			adjustReputation(tx, loser, -settings.reputationLoss);

			tx.update(resolution)
				.set({
					status: upheld ? 'accepted' : 'overturned',
					deciderId: input.userId,
					decidedAt: now
				})
				.where(eq(resolution.marketId, m.id))
				.run();
			settleMarket(tx, m.id, input.outcome, now);
		},
		{ behavior: 'immediate' }
	);
}
