import { MAX_PRICE, MIN_PRICE, SHARE_PAYOUT } from '#lib/config.ts';
import { outcomePrice } from '#lib/outcome.ts';
import { and, eq, sql } from 'drizzle-orm';
import { adjustBalance, getProfile, UserError } from '../accounts.ts';
import {
	market,
	order,
	position,
	trade,
	type OrderSide,
	type Outcome
} from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';
import { crossesOwnOrder, isValidPrice, match, type BookOrder, type Taker } from './book.ts';

export type OrderInput = {
	marketId: string;
	userId: string;
	outcome: Outcome;
	side: OrderSide;
} & ({ type: 'limit'; price: number; shares: number } | { type: 'market'; shares: number });

export interface OrderResult {
	orderId: number;
	filled: number;
	credits: number;
	resting: number;
}

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

const openOrders = (db: Db, marketId: string): BookOrder[] =>
	db
		.select({
			id: order.id,
			userId: order.userId,
			outcome: order.outcome,
			side: order.side,
			price: order.price,
			remaining: order.remaining
		})
		.from(order)
		.where(and(eq(order.marketId, marketId), eq(order.status, 'open')))
		.all();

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

export function availableShares(db: Db, marketId: string, userId: string, outcome: Outcome) {
	const reserved =
		db
			.select({ total: sql<number>`coalesce(sum(${order.remaining}), 0)` })
			.from(order)
			.where(
				and(
					eq(order.marketId, marketId),
					eq(order.userId, userId),
					eq(order.outcome, outcome),
					eq(order.side, 'sell'),
					eq(order.status, 'open')
				)
			)
			.get()?.total ?? 0;
	return getPosition(db, marketId, userId, outcome).shares - reserved;
}

function settleLeg(
	db: Db,
	party: { marketId: string; userId: string; outcome: Outcome; side: OrderSide },
	shares: number,
	yesPrice: number,
	isMaker: boolean
) {
	const credits = outcomePrice(party.outcome, yesPrice) * shares;
	const held = getPosition(db, party.marketId, party.userId, party.outcome);

	if (party.side === 'buy') {
		db.insert(position)
			.values({ ...party, shares, cost: credits })
			.onConflictDoUpdate({
				target: [position.marketId, position.userId, position.outcome],
				set: {
					shares: sql`${position.shares} + ${shares}`,
					cost: sql`${position.cost} + ${credits}`
				}
			})
			.run();
		if (!isMaker) adjustBalance(db, party.userId, -credits, 'trade', party.marketId);
	} else {
		if (held.shares < shares) throw new Error('Selling more shares than held');
		const costSold = Math.round((held.cost * shares) / held.shares);
		db.update(position)
			.set({ shares: held.shares - shares, cost: held.cost - costSold })
			.where(
				and(
					eq(position.marketId, party.marketId),
					eq(position.userId, party.userId),
					eq(position.outcome, party.outcome)
				)
			)
			.run();
		adjustBalance(db, party.userId, credits, 'trade', party.marketId);
	}
	return credits;
}

export function placeOrder(db: Db, input: OrderInput, now: Date): OrderResult {
	return db.transaction(
		(tx) => {
			const m = tx.select().from(market).where(eq(market.id, input.marketId)).get();
			if (!m) throw new UserError('Market not found');
			if (m.status !== 'open' || now >= m.closesAt) throw new UserError('Trading has closed');

			const { marketId, userId, outcome, side } = input;
			const balance = getProfile(tx, userId).balance;
			let taker: Taker;

			if (input.type === 'limit') {
				if (!isValidPrice(input.price))
					throw new UserError(`Price must be between ${MIN_PRICE} and ${MAX_PRICE}`);
				if (!isPositiveInt(input.shares)) throw new UserError('Enter a whole number of shares');
				taker = { userId, outcome, side, price: input.price, shares: input.shares };
				if (side === 'buy' && input.price * input.shares > balance)
					throw new UserError('Not enough credits');
			} else {
				if (!isPositiveInt(input.shares)) throw new UserError('Enter a whole number of shares');
				taker =
					side === 'buy'
						? { userId, outcome, side, price: MAX_PRICE, shares: input.shares }
						: { userId, outcome, side, price: MIN_PRICE, shares: input.shares };
			}

			if (side === 'sell' && availableShares(tx, marketId, userId, outcome) < taker.shares)
				throw new UserError('Not enough shares');

			const book = openOrders(tx, marketId);
			if (input.type === 'limit' && crossesOwnOrder(taker, book))
				throw new UserError('This order would trade against one of your own orders');

			const fills = match(taker, book);
			const filled = fills.reduce((sum, f) => sum + f.shares, 0);
			if (input.type === 'market' && filled === 0)
				throw new UserError('No matching orders in the book');
			if (
				input.type === 'market' &&
				side === 'buy' &&
				fills.reduce((sum, f) => sum + f.shares * outcomePrice(outcome, f.yesPrice), 0) > balance
			)
				throw new UserError('Not enough credits');

			const shares = input.type === 'limit' ? input.shares : filled;
			const resting = shares - filled;
			const price = input.type === 'limit' ? input.price : taker.price;
			const takerId = tx
				.insert(order)
				.values({
					marketId,
					userId,
					outcome,
					side,
					price,
					shares,
					remaining: resting,
					status: resting > 0 ? 'open' : 'filled',
					createdAt: now
				})
				.returning({ id: order.id })
				.get().id;

			let credits = 0;
			for (const fill of fills) {
				const { maker } = fill;
				credits += settleLeg(
					tx,
					{ marketId, userId, outcome, side },
					fill.shares,
					fill.yesPrice,
					false
				);
				settleLeg(tx, { marketId, ...maker }, fill.shares, fill.yesPrice, true);

				const left = maker.remaining - fill.shares;
				tx.update(order)
					.set({ remaining: left, status: left > 0 ? 'open' : 'filled' })
					.where(eq(order.id, maker.id))
					.run();
				tx.insert(trade)
					.values({
						marketId,
						makerOrderId: maker.id,
						takerOrderId: takerId,
						yesPrice: fill.yesPrice,
						shares: fill.shares,
						createdAt: now
					})
					.run();
			}

			if (fills.length > 0) {
				tx.update(market)
					.set({
						lastPrice: fills.at(-1)!.yesPrice,
						volume: sql`${market.volume} + ${credits}`
					})
					.where(eq(market.id, marketId))
					.run();
			}
			if (side === 'buy' && resting > 0)
				adjustBalance(tx, userId, -resting * price, 'order_hold', marketId);

			return { orderId: takerId, filled, credits, resting };
		},
		{ behavior: 'immediate' }
	);
}

function releaseOrder(db: Db, o: typeof order.$inferSelect) {
	db.update(order).set({ status: 'cancelled' }).where(eq(order.id, o.id)).run();
	if (o.side === 'buy')
		adjustBalance(db, o.userId, o.remaining * o.price, 'order_release', o.marketId);
}

export function releaseUserOrders(db: Db, userId: string) {
	const open = db
		.select()
		.from(order)
		.where(and(eq(order.userId, userId), eq(order.status, 'open')))
		.all();
	for (const o of open) releaseOrder(db, o);
}

export function releaseOpenOrders(db: Db, marketId: string) {
	const open = db
		.select()
		.from(order)
		.where(and(eq(order.marketId, marketId), eq(order.status, 'open')))
		.all();
	for (const o of open) releaseOrder(db, o);
}

export function cancelOrder(db: Db, userId: string, orderId: number) {
	db.transaction(
		(tx) => {
			const o = tx
				.select()
				.from(order)
				.where(and(eq(order.id, orderId), eq(order.userId, userId), eq(order.status, 'open')))
				.get();
			if (!o) throw new UserError('Order not found');
			releaseOrder(tx, o);
		},
		{ behavior: 'immediate' }
	);
}

export function settleMarket(db: Db, marketId: string, outcome: Outcome, now: Date) {
	releaseOpenOrders(db, marketId);

	const winners = db
		.select()
		.from(position)
		.where(and(eq(position.marketId, marketId), eq(position.outcome, outcome)))
		.all();
	for (const p of winners) adjustBalance(db, p.userId, p.shares * SHARE_PAYOUT, 'payout', marketId);

	db.update(market)
		.set({ status: 'resolved', outcome, resolvedAt: now })
		.where(eq(market.id, marketId))
		.run();
}
