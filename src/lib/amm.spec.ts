import { describe, expect, it } from 'vitest';
import { affordable, buyCost, maxSubsidy, priceOf, sellValue, yesChance } from './amm.ts';

const fresh = { yes: 0, no: 0, liquidity: 25 };

describe('amm', () => {
	it('starts at even odds', () => {
		expect(yesChance(fresh)).toBe(50);
		expect(priceOf(fresh, 'no')).toBe(50);
	});

	it('raises the price of what people buy', () => {
		const after = { ...fresh, yes: 10 };
		expect(yesChance(after)).toBeCloseTo(59.87, 2);
		expect(priceOf(after, 'no')).toBeCloseTo(40.13, 2);
	});

	it('charges between the start and end price for a buy', () => {
		expect(buyCost(fresh, 'yes', 10)).toBe(550);
		expect(buyCost(fresh, 'no', 10)).toBe(550);
		expect(buyCost(fresh, 'yes', 1)).toBe(51);
	});

	it('never pays back more than a buy cost', () => {
		for (const shares of [1, 3, 10, 40]) {
			const after = { ...fresh, yes: shares };
			expect(sellValue(after, 'yes', shares)).toBeLessThanOrEqual(buyCost(fresh, 'yes', shares));
			expect(buyCost(fresh, 'yes', shares) - sellValue(after, 'yes', shares)).toBeLessThanOrEqual(
				1
			);
		}
	});

	it('keeps whole-credit prices consistent when trading in steps', () => {
		let pool = fresh;
		let paid = 0;
		for (let i = 0; i < 10; i++) {
			paid += buyCost(pool, 'yes', 1);
			pool = { ...pool, yes: pool.yes + 1 };
		}
		expect(paid).toBeGreaterThanOrEqual(buyCost(fresh, 'yes', 10));
		expect(paid - buyCost(fresh, 'yes', 10)).toBeLessThanOrEqual(10);
	});

	it('finds the most shares a budget can buy', () => {
		expect(affordable(fresh, 'yes', 549)).toBe(9.98);
		expect(affordable(fresh, 'yes', 550)).toBe(10);
		expect(affordable(fresh, 'yes', 1e300)).toBeGreaterThan(0);
		expect(affordable(fresh, 'yes', Infinity)).toBeGreaterThan(0);
		expect(affordable(fresh, 'yes', NaN)).toBe(0);
		expect(affordable(fresh, 'yes', 50)).toBe(0.99);
	});

	it('caps what a market can lose', () => {
		const shares = 500;
		const paid = buyCost(fresh, 'yes', shares);
		expect(shares * 100 - paid).toBeLessThanOrEqual(maxSubsidy(25));
		expect(maxSubsidy(25)).toBe(1733);
	});
});
