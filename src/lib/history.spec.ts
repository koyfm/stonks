import { describe, expect, it } from 'vitest';
import { priceWindow } from './history.ts';

const hour = (h: number) => new Date(Date.UTC(2026, 0, 1, h));
const history = [
	{ t: hour(0), price: 50 },
	{ t: hour(2), price: 60 },
	{ t: hour(5), price: 40 }
];

describe('priceWindow', () => {
	it('is empty without trades', () => {
		expect(priceWindow([], { end: hour(6), span: null })).toEqual([]);
	});

	it('runs from the first trade to the end', () => {
		expect(priceWindow(history, { end: hour(6), span: null })).toEqual([
			{ t: hour(0), price: 50 },
			{ t: hour(2), price: 60 },
			{ t: hour(5), price: 40 },
			{ t: hour(6), price: 40 }
		]);
	});

	it('starts a window at the price before it', () => {
		expect(priceWindow(history, { end: hour(6), span: 3 * 3_600_000 })).toEqual([
			{ t: hour(3), price: 60 },
			{ t: hour(5), price: 40 },
			{ t: hour(6), price: 40 }
		]);
	});

	it('ends at the current chance', () => {
		expect(priceWindow(history, { end: hour(6), span: null, current: 45 }).at(-1)).toEqual({
			t: hour(6),
			price: 45
		});
	});

	it('ignores trades after the end', () => {
		expect(priceWindow(history, { end: hour(3), span: null }).at(-1)).toEqual({
			t: hour(3),
			price: 60
		});
	});
});
