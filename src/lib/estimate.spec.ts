import { describe, expect, it } from 'vitest';
import { estimate } from './estimate.ts';

const asks = [
	{ price: 40, shares: 5 },
	{ price: 50, shares: 10 }
];

describe('estimate', () => {
	it('walks the book when buying with credits', () => {
		expect(estimate(asks, 'buy', 300)).toEqual({ shares: 7, credits: 300, averagePrice: 300 / 7 });
	});

	it('stops at whole shares', () => {
		expect(estimate(asks, 'buy', 39)).toEqual({ shares: 0, credits: 0, averagePrice: 0 });
	});

	it('sells a number of shares', () => {
		expect(estimate(asks, 'sell', 6)).toEqual({ shares: 6, credits: 250, averagePrice: 250 / 6 });
	});

	it('fills only what the book has', () => {
		expect(estimate(asks, 'sell', 100).shares).toBe(15);
	});
});
