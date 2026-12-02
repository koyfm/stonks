import { describe, expect, it } from 'vitest';
import { parse } from './forms.ts';
import { SignUpForm } from './schemas.ts';

describe('form schemas', () => {
	it('validates sign ups', () => {
		const valid = { name: ' Ann ', email: 'ann@example.com', password: 'long enough' };
		expect(parse(SignUpForm, valid).name).toBe('Ann');
		expect(() => parse(SignUpForm, { ...valid, email: 'nope' })).toThrow('valid email');
		expect(() => parse(SignUpForm, { ...valid, password: 'short' })).toThrow('at least 8');
	});
});
