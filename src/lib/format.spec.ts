import { describe, expect, it } from 'vitest';
import { credits, percent, volume } from './format.ts';

describe('format', () => {
	it('shows near-certain chances without rounding to 0% or 100%', () => {
		expect(percent(0)).toBe('0%');
		expect(percent(0.4)).toBe('<1%');
		expect(percent(42.6)).toBe('43%');
		expect(percent(99.6)).toBe('>99%');
		expect(percent(100)).toBe('100%');
	});

	it('formats credits and volume', () => {
		expect(credits(12345)).toBe('12,345');
		expect(volume(950)).toBe('950');
		expect(volume(12_500)).toBe('12.5K');
	});
});
