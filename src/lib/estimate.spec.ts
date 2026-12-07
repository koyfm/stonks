import { describe, expect, it } from 'vitest';
import { affordable, estimate } from './estimate.ts';

const asks = [
	{ price: 40, shares: 5 },
	{ price: 50, shares: 10 }
];

describe('estimate', () => {
	it('walks the book for a number of shares', () => {
		expect(estimate(asks, 7)).toEqual({ shares: 7, credits: 300, averagePrice: 300 / 7 });
	});

	it('fills only what the book has', () => {
		expect(estimate(asks, 100).shares).toBe(15);
	});

	it('handles an empty order', () => {
		expect(estimate(asks, 0)).toEqual({ shares: 0, credits: 0, averagePrice: 0 });
	});
});

describe('affordable', () => {
	it('counts the shares a budget can buy across levels', () => {
		expect(affordable(asks, 300)).toBe(7);
	});

	it('stops at whole shares', () => {
		expect(affordable(asks, 39)).toBe(0);
	});

	it('is capped by the book', () => {
		expect(affordable(asks, 10_000)).toBe(15);
	});
});
