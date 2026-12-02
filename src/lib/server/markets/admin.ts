import { eq } from 'drizzle-orm';
import { adjustBalance, UserError } from '../accounts.ts';
import { record } from '../admin/audit.ts';
import { requireAdmin } from '../admin/users.ts';
import { market, position, resolution } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';
import { releaseOpenOrders } from './trading.ts';

function refundMarket(db: Db, marketId: string) {
	releaseOpenOrders(db, marketId);

	const positions = db.select().from(position).where(eq(position.marketId, marketId)).all();
	for (const p of positions) adjustBalance(db, p.userId, p.cost, 'refund', marketId);
	db.delete(position).where(eq(position.marketId, marketId)).run();

	const r = db.select().from(resolution).where(eq(resolution.marketId, marketId)).get();
	if (r && r.status !== 'accepted' && r.status !== 'overturned') {
		adjustBalance(db, r.proposerId, r.bond, 'bond_return', marketId);
		if (r.disputerId) adjustBalance(db, r.disputerId, r.bond, 'bond_return', marketId);
		db.delete(resolution).where(eq(resolution.marketId, marketId)).run();
	}
}

export function cancelMarket(db: Db, input: { marketId: string; userId: string }, now: Date) {
	db.transaction(
		(tx) => {
			requireAdmin(tx, input.userId);
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!m) throw new UserError('Market not found');
			if (m.status === 'resolved' || m.status === 'cancelled')
				throw new UserError('Only unresolved markets can be cancelled');
			refundMarket(tx, m.id);
			tx.update(market)
				.set({ status: 'cancelled', resolvedAt: now })
				.where(eq(market.id, m.id))
				.run();
			record(tx, {
				actorId: input.userId,
				action: 'cancel_market',
				details: { label: 'Cancelled market', note: m.question }
			});
		},
		{ behavior: 'immediate' }
	);
}

export function deleteMarket(db: Db, input: { marketId: string; userId: string }) {
	db.transaction(
		(tx) => {
			requireAdmin(tx, input.userId);
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!m) throw new UserError('Market not found');
			if (m.status !== 'resolved') refundMarket(tx, m.id);
			tx.delete(market).where(eq(market.id, m.id)).run();
			record(tx, {
				actorId: input.userId,
				action: 'delete_market',
				details: { label: 'Deleted market', note: m.question }
			});
		},
		{ behavior: 'immediate' }
	);
}
