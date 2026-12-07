import { describe, expect, it } from 'vitest';
import { UserError } from './accounts.ts';
import { parse } from './forms.ts';
import { MarketForm, OrderForm, SignUpForm } from './schemas.ts';

describe('form schemas', () => {
	it('parses a limit order', () => {
		expect(
			parse(OrderForm, { outcome: 'no', side: 'buy', type: 'limit', price: '35', shares: ' 4 ' })
		).toEqual({ outcome: 'no', side: 'buy', type: 'limit', price: 35, shares: 4 });
	});

	it('parses a market order', () => {
		expect(parse(OrderForm, { outcome: 'yes', side: 'sell', type: 'market', shares: '7' })).toEqual(
			{ outcome: 'yes', side: 'sell', type: 'market', shares: 7 }
		);
	});

	it('rejects bad numbers with a readable message', () => {
		const order = { outcome: 'yes', side: 'buy', type: 'limit', price: '35' };
		expect(() => parse(OrderForm, { ...order, shares: '' })).toThrow('Enter a number of shares');
		expect(() => parse(OrderForm, { ...order, shares: '1.5' })).toThrow('whole number');
		expect(() => parse(OrderForm, { ...order, shares: 'abc' })).toThrow(UserError);
	});

	it('rejects unknown outcomes', () => {
		expect(() =>
			parse(OrderForm, { outcome: 'maybe', side: 'buy', type: 'market', shares: '5' })
		).toThrow('Choose Yes or No');
	});

	it('converts the closing time to a date', () => {
		const { closesAt } = parse(MarketForm, {
			question: ' Will it work? ',
			rules: 'Yes if so.',
			closesAt: '2099-01-01T12:00:00.000Z'
		});
		expect(closesAt).toEqual(new Date('2099-01-01T12:00:00.000Z'));
		expect(() => parse(MarketForm, { question: 'q', rules: 'r', closesAt: '' })).toThrow(
			'Choose a closing time'
		);
	});

	it('validates sign ups', () => {
		const valid = { name: ' Ann ', email: 'ann@example.com', password: 'long enough' };
		expect(parse(SignUpForm, valid).name).toBe('Ann');
		expect(() => parse(SignUpForm, { ...valid, email: 'nope' })).toThrow('valid email');
		expect(() => parse(SignUpForm, { ...valid, password: 'short' })).toThrow('at least 8');
	});
});
