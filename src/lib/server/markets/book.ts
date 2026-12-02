import { MAX_PRICE, MIN_PRICE, SHARE_PAYOUT } from '#lib/config.ts';
import { outcomePrice } from '#lib/outcome.ts';
import type { OrderSide, Outcome } from '../db/market.schema.ts';

export interface BookOrder {
	id: number;
	userId: string;
	outcome: Outcome;
	side: OrderSide;
	price: number;
	remaining: number;
}

export interface Taker {
	userId: string;
	outcome: Outcome;
	side: OrderSide;
	price: number;
	shares: number;
	budget?: number;
}

export interface Fill {
	maker: BookOrder;
	shares: number;
	yesPrice: number;
}

export const isBid = (o: Pick<BookOrder, 'outcome' | 'side'>) =>
	(o.outcome === 'yes') === (o.side === 'buy');

export const isValidPrice = (price: number) =>
	Number.isInteger(price) && price >= MIN_PRICE && price <= MAX_PRICE;

const crosses = (bid: boolean, limit: number, yesPrice: number) =>
	bid ? yesPrice <= limit : yesPrice >= limit;

export function crossesOwnOrder(taker: Taker, book: readonly BookOrder[]) {
	const bid = isBid(taker);
	const limit = outcomePrice(taker.outcome, taker.price);
	return book.some(
		(o) =>
			o.userId === taker.userId &&
			o.remaining > 0 &&
			isBid(o) !== bid &&
			crosses(bid, limit, outcomePrice(o.outcome, o.price))
	);
}

export function match(taker: Taker, book: readonly BookOrder[]): Fill[] {
	const bid = isBid(taker);
	const limit = outcomePrice(taker.outcome, taker.price);

	const makers = book
		.filter((o) => o.userId !== taker.userId && o.remaining > 0 && isBid(o) !== bid)
		.map((o) => ({ order: o, yesPrice: outcomePrice(o.outcome, o.price) }))
		.filter(({ yesPrice }) => crosses(bid, limit, yesPrice))
		.sort((a, b) =>
			a.yesPrice !== b.yesPrice
				? bid
					? a.yesPrice - b.yesPrice
					: b.yesPrice - a.yesPrice
				: a.order.id - b.order.id
		);

	const fills: Fill[] = [];
	let shares = taker.shares;
	let budget = taker.budget ?? Infinity;

	for (const { order, yesPrice } of makers) {
		if (shares <= 0) break;
		let size = Math.min(shares, order.remaining);
		if (taker.side === 'buy') {
			size = Math.min(size, Math.floor(budget / outcomePrice(taker.outcome, yesPrice)));
			if (size <= 0) break;
			budget -= size * outcomePrice(taker.outcome, yesPrice);
		}
		fills.push({ maker: order, shares: size, yesPrice });
		shares -= size;
	}

	return fills;
}

export interface Level {
	price: number;
	shares: number;
}

export function depth(book: readonly BookOrder[], outcome: Outcome) {
	const asks = new Map<number, number>();
	const bids = new Map<number, number>();
	for (const o of book) {
		if (o.remaining <= 0) continue;
		const offersOutcome = (o.outcome === outcome) === (o.side === 'sell');
		const price = o.outcome === outcome ? o.price : SHARE_PAYOUT - o.price;
		const side = offersOutcome ? asks : bids;
		side.set(price, (side.get(price) ?? 0) + o.remaining);
	}
	const levels = (m: Map<number, number>) => [...m].map(([price, shares]) => ({ price, shares }));
	return {
		asks: levels(asks).sort((a, b) => a.price - b.price),
		bids: levels(bids).sort((a, b) => b.price - a.price)
	};
}

export function chance(book: readonly BookOrder[], lastPrice: number | null): number {
	const { asks, bids } = depth(book, 'yes');
	const ask = asks[0]?.price;
	const bid = bids[0]?.price;
	if (ask !== undefined && bid !== undefined && ask - bid <= 10) return (ask + bid) / 2;
	return lastPrice ?? (ask !== undefined && bid !== undefined ? (ask + bid) / 2 : 50);
}
