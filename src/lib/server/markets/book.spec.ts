import { describe, expect, it } from 'vitest';
import { chance, depth, match, type BookOrder } from './book.ts';

let nextId = 1;
const order = (o: Omit<BookOrder, 'id' | 'remaining'> & { remaining?: number }): BookOrder => ({
	id: nextId++,
	remaining: 10,
	...o
});

describe('match', () => {
	it('mints a pair when a YES buyer meets a NO buyer', () => {
		const noBuyer = order({ userId: 'b', outcome: 'no', side: 'buy', price: 40 });
		const fills = match({ userId: 'a', outcome: 'yes', side: 'buy', price: 60, shares: 5 }, [
			noBuyer
		]);
		expect(fills).toEqual([{ maker: noBuyer, shares: 5, yesPrice: 60 }]);
	});

	it('fills at the maker price, best price first, then oldest', () => {
		const older = order({ userId: 'b', outcome: 'yes', side: 'sell', price: 55 });
		const newer = order({ userId: 'c', outcome: 'yes', side: 'sell', price: 55 });
		const best = order({ userId: 'd', outcome: 'no', side: 'buy', price: 48 });
		const fills = match({ userId: 'a', outcome: 'yes', side: 'buy', price: 60, shares: 25 }, [
			newer,
			older,
			best
		]);
		expect(fills.map((f) => [f.maker.id, f.shares, f.yesPrice])).toEqual([
			[best.id, 10, 52],
			[older.id, 10, 55],
			[newer.id, 5, 55]
		]);
	});

	it('does not cross the limit or match the same side', () => {
		const book = [
			order({ userId: 'b', outcome: 'yes', side: 'sell', price: 61 }),
			order({ userId: 'c', outcome: 'yes', side: 'buy', price: 59 }),
			order({ userId: 'd', outcome: 'no', side: 'sell', price: 41 })
		];
		expect(match({ userId: 'a', outcome: 'yes', side: 'buy', price: 60, shares: 5 }, book)).toEqual(
			[]
		);
	});

	it('merges when a NO seller meets a YES seller', () => {
		const yesSeller = order({ userId: 'b', outcome: 'yes', side: 'sell', price: 70 });
		const fills = match({ userId: 'a', outcome: 'no', side: 'sell', price: 25, shares: 3 }, [
			yesSeller
		]);
		expect(fills).toEqual([{ maker: yesSeller, shares: 3, yesPrice: 70 }]);
	});

	it('skips the taker’s own orders', () => {
		const own = order({ userId: 'a', outcome: 'yes', side: 'sell', price: 50 });
		expect(
			match({ userId: 'a', outcome: 'yes', side: 'buy', price: 60, shares: 5 }, [own])
		).toEqual([]);
	});

	it('stops when the budget runs out', () => {
		const book = [
			order({ userId: 'b', outcome: 'yes', side: 'sell', price: 40 }),
			order({ userId: 'c', outcome: 'yes', side: 'sell', price: 50 })
		];
		const fills = match(
			{ userId: 'a', outcome: 'yes', side: 'buy', price: 99, shares: Infinity, budget: 470 },
			book
		);
		expect(fills.map((f) => f.shares)).toEqual([10, 1]);
	});
});

describe('depth', () => {
	const book = [
		order({ userId: 'a', outcome: 'yes', side: 'buy', price: 60 }),
		order({ userId: 'b', outcome: 'no', side: 'sell', price: 40, remaining: 5 }),
		order({ userId: 'c', outcome: 'no', side: 'buy', price: 30 })
	];

	it('shows both sides in the requested outcome’s prices', () => {
		expect(depth(book, 'yes')).toEqual({
			asks: [{ price: 70, shares: 10 }],
			bids: [{ price: 60, shares: 15 }]
		});
		expect(depth(book, 'no')).toEqual({
			asks: [{ price: 40, shares: 15 }],
			bids: [{ price: 30, shares: 10 }]
		});
	});
});

describe('chance', () => {
	it('uses the midpoint when the spread is tight', () => {
		const book = [
			order({ userId: 'a', outcome: 'yes', side: 'buy', price: 60 }),
			order({ userId: 'b', outcome: 'yes', side: 'sell', price: 64 })
		];
		expect(chance(book, 30)).toBe(62);
	});

	it('falls back to the last trade when the spread is wide', () => {
		const book = [
			order({ userId: 'a', outcome: 'yes', side: 'buy', price: 20 }),
			order({ userId: 'b', outcome: 'yes', side: 'sell', price: 80 })
		];
		expect(chance(book, 30)).toBe(30);
		expect(chance([], null)).toBe(50);
	});
});
