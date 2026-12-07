import { describe, expect, it } from 'vitest';
import { count, money, percent, price, signedMoney, toAmount, volume } from './format.ts';

describe('format', () => {
	it('shows near-certain chances without rounding to 0% or 100%', () => {
		expect(percent(0)).toBe('0%');
		expect(percent(0.4)).toBe('<1%');
		expect(percent(42.6)).toBe('43%');
		expect(percent(99.6)).toBe('>99%');
		expect(percent(100)).toBe('100%');
	});

	it('formats counts, money and volume', () => {
		expect(count(12345)).toBe('12,345');
		expect(money(123456)).toBe('$1,234.56');
		expect(signedMoney(-250)).toBe('−$2.50');
		expect(signedMoney(5)).toBe('+$0.05');
		expect(volume(95_000)).toBe('$950');
		expect(volume(1_250_000)).toBe('$12.5K');
	});

	it('formats share prices in cents', () => {
		expect(price(32)).toBe('32¢');
		expect(price(37.84)).toBe('37.8¢');
	});

	it('converts dollars to stored amounts without float errors', () => {
		expect(toAmount(0.29)).toBe(29);
		expect(toAmount(10.1)).toBe(1010);
	});
});
