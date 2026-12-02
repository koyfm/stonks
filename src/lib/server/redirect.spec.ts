import { describe, expect, it } from 'vitest';
import { safeRedirect } from './redirect.ts';

const url = new URL('http://localhost:3000/login');

describe('safeRedirect', () => {
	it.each([
		['/portfolio', '/portfolio'],
		['/market/x?outcome=no', '/market/x?outcome=no'],
		[null, '/'],
		['//evil.example', '/'],
		['/\\evil.example', '/'],
		['https://evil.example/', '/'],
		['javascript:alert(1)', '/']
	])('%s -> %s', (to, expected) => {
		expect(safeRedirect(to, url)).toBe(expected);
	});
});
