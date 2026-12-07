import { describe, expect, it } from 'vitest';
import { UserError } from './accounts.ts';
import { parse } from './forms.ts';
import { MarketForm, SignUpForm, TradeForm } from './schemas.ts';

describe('form schemas', () => {
	it('parses a trade', () => {
		expect(parse(TradeForm, { outcome: 'no', side: 'buy', amount: ' 4.29 ' })).toEqual({
			outcome: 'no',
			side: 'buy',
			amount: 429
		});
		expect(parse(TradeForm, { outcome: 'yes', side: 'sell', shares: '4' })).toEqual({
			outcome: 'yes',
			side: 'sell',
			shares: 4
		});
	});

	it('rejects bad numbers with a readable message', () => {
		const order = { outcome: 'yes', side: 'sell' };
		expect(() => parse(TradeForm, { ...order, shares: '' })).toThrow('Enter a number of shares');
		expect(() => parse(TradeForm, { ...order, shares: '1.555' })).toThrow('at most 2 decimals');
		expect(parse(TradeForm, { ...order, shares: '1.5' })).toMatchObject({ shares: 1.5 });
		expect(() => parse(TradeForm, { ...order, shares: 'abc' })).toThrow(UserError);
	});

	it('reads dollar amounts with at most 2 decimals', () => {
		const buy = { outcome: 'yes', side: 'buy' };
		expect(parse(TradeForm, { ...buy, amount: '10' })).toMatchObject({ amount: 1000 });
		expect(() => parse(TradeForm, { ...buy, amount: '1.005' })).toThrow('at most 2 decimals');
		expect(() => parse(TradeForm, { ...buy, amount: '' })).toThrow('Enter an amount');
	});

	it('rejects unknown outcomes', () => {
		expect(() => parse(TradeForm, { outcome: 'maybe', side: 'buy', amount: '5' })).toThrow(
			'Choose Yes or No'
		);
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
