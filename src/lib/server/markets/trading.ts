import {
	affordable,
	buyCost,
	isShareAmount,
	roundShares,
	sellValue,
	yesChance,
	type Pool
} from '#lib/amm.ts';
import { SHARE_PAYOUT } from '#lib/config.ts';
import { and, eq, sql } from 'drizzle-orm';
import { adjustBalance, getProfile, UserError } from '../accounts.ts';
import { market, position, trade, type Outcome, type TradeSide } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';

export type TradeInput = {
	marketId: string;
	userId: string;
	outcome: Outcome;
	side: TradeSide;
} & ({ amount: number } | { shares: number });

export interface TradeResult {
	side: TradeSide;
	shares: number;
	credits: number;
}

export const poolOf = (m: { yesShares: number; noShares: number; liquidity: number }): Pool => ({
	yes: m.yesShares,
	no: m.noShares,
	liquidity: m.liquidity
});

export function getPosition(db: Db, marketId: string, userId: string, outcome: Outcome) {
	return (
		db
			.select()
			.from(position)
			.where(
				and(
					eq(position.marketId, marketId),
					eq(position.userId, userId),
					eq(position.outcome, outcome)
				)
			)
			.get() ?? { marketId, userId, outcome, shares: 0, cost: 0 }
	);
}

export function placeTrade(db: Db, input: TradeInput, now: Date): TradeResult {
	return db.transaction(
		(tx) => {
			const { marketId, userId, outcome, side } = input;
			const m = tx.select().from(market).where(eq(market.id, marketId)).get();
			if (!m) throw new UserError('Market not found');
			if (m.status !== 'open' || now >= m.closesAt) throw new UserError('Trading has closed');

			const pool = poolOf(m);
			let shares: number;
			if ('amount' in input) {
				if (side !== 'buy') throw new UserError('Sell a number of shares');
				if (!Number.isInteger(input.amount) || input.amount <= 0)
					throw new UserError('Enter a valid amount');
				if (input.amount > getProfile(tx, userId).balance) throw new UserError('Not enough money');
				shares = affordable(pool, outcome, input.amount);
				if (shares === 0) throw new UserError('That amount is too small');
			} else {
				shares = input.shares;
				if (!isShareAmount(shares) || shares <= 0)
					throw new UserError('Use at most 2 decimals for shares');
				shares = roundShares(shares);
			}
			const held = getPosition(tx, marketId, userId, outcome);
			let credits: number;

			if (side === 'buy') {
				credits = buyCost(pool, outcome, shares);
				if (credits > getProfile(tx, userId).balance) throw new UserError('Not enough money');
				adjustBalance(tx, userId, -credits, 'trade', marketId);
				tx.insert(position)
					.values({ marketId, userId, outcome, shares, cost: credits })
					.onConflictDoUpdate({
						target: [position.marketId, position.userId, position.outcome],
						set: {
							shares: sql`round(${position.shares} + ${shares}, 2)`,
							cost: sql`${position.cost} + ${credits}`
						}
					})
					.run();
			} else {
				if (roundShares(held.shares) < shares) throw new UserError('Not enough shares');
				credits = sellValue(pool, outcome, shares);
				const costSold = Math.round((held.cost * shares) / held.shares);
				tx.update(position)
					.set({ shares: roundShares(held.shares - shares), cost: held.cost - costSold })
					.where(
						and(
							eq(position.marketId, marketId),
							eq(position.userId, userId),
							eq(position.outcome, outcome)
						)
					)
					.run();
				adjustBalance(tx, userId, credits, 'trade', marketId);
			}

			const delta = side === 'buy' ? shares : -shares;
			const after = { ...pool, [outcome]: roundShares(pool[outcome] + delta) };
			tx.update(market)
				.set({
					yesShares: after.yes,
					noShares: after.no,
					volume: sql`${market.volume} + ${credits}`
				})
				.where(eq(market.id, marketId))
				.run();
			tx.insert(trade)
				.values({
					marketId,
					userId,
					outcome,
					side,
					shares,
					credits,
					yesPrice: yesChance(after),
					createdAt: now
				})
				.run();

			return { side, shares, credits };
		},
		{ behavior: 'immediate' }
	);
}

export function settleMarket(db: Db, marketId: string, outcome: Outcome, now: Date) {
	const winners = db
		.select()
		.from(position)
		.where(and(eq(position.marketId, marketId), eq(position.outcome, outcome)))
		.all();
	for (const p of winners)
		adjustBalance(db, p.userId, Math.round(p.shares * SHARE_PAYOUT), 'payout', marketId);

	db.update(market)
		.set({ status: 'resolved', outcome, resolvedAt: now })
		.where(eq(market.id, marketId))
		.run();
}
