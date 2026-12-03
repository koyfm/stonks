import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	authOptions: {
		sso: { name: 'PocketID' },
		passwordLogin: false
	},
	signInEmail: vi.fn(),
	signUpEmail: vi.fn()
}));

vi.mock('#lib/server/auth.ts', () => ({
	authOptions: mocks.authOptions,
	auth: {
		api: {
			signInEmail: mocks.signInEmail,
			signUpEmail: mocks.signUpEmail
		}
	}
}));

const { actions, load } = await import('./+page.server.ts');

const event = (action: string, body: Record<string, string>) => {
	const url = new URL(`http://localhost/login?/${action}`);
	return {
		url,
		request: new Request(url, { method: 'POST', body: new URLSearchParams(body) })
	} as never;
};

describe('login with password login disabled', () => {
	beforeEach(() => vi.clearAllMocks());

	it('only offers SSO', async () => {
		const data = await load({ locals: {}, url: new URL('http://localhost/login') } as never);
		expect(data).toEqual({ ssoName: 'PocketID', passwordLogin: false });
	});

	it('rejects password sign in', async () => {
		const result = await actions.signIn!(
			event('signIn', { email: 'a@example.com', password: 'correct horse' })
		);
		expect(result).toMatchObject({ status: 403 });
		expect(mocks.signInEmail).not.toHaveBeenCalled();
	});

	it('rejects password sign up', async () => {
		const result = await actions.signUp!(
			event('signUp', { name: 'A', email: 'a@example.com', password: 'correct horse' })
		);
		expect(result).toMatchObject({ status: 403 });
		expect(mocks.signUpEmail).not.toHaveBeenCalled();
	});
});
