import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	authOptions: {
		sso: { name: 'PocketID', autoLaunch: false },
		passwordLogin: false
	},
	signInEmail: vi.fn(),
	signUpEmail: vi.fn(),
	signInSocial: vi.fn()
}));

vi.mock('#lib/server/db/index.ts', () => ({ db: {} }));
vi.mock('#lib/server/settings.ts', () => ({ getSettings: () => ({ allowSignUp: true }) }));

vi.mock('#lib/server/auth.ts', () => ({
	SIGN_UPS_CLOSED: 'Sign-ups are closed.',
	authOptions: mocks.authOptions,
	auth: {
		api: {
			signInEmail: mocks.signInEmail,
			signUpEmail: mocks.signUpEmail,
			signInSocial: mocks.signInSocial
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
		expect(data).toEqual({ ssoName: 'PocketID', passwordLogin: false, canSignUp: false });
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

describe('auto-launching SSO', () => {
	const provider = 'https://id.example.com/authorize';

	beforeEach(() => {
		vi.clearAllMocks();
		mocks.authOptions.sso.autoLaunch = true;
		mocks.signInSocial.mockResolvedValue({ url: provider });
	});

	afterEach(() => {
		mocks.authOptions.sso.autoLaunch = false;
	});

	const visit = (path: string) =>
		load({ locals: {}, url: new URL(path, 'http://localhost') } as never);

	it('redirects to the provider', async () => {
		await expect(visit('/login?redirectTo=%2Fprofile')).rejects.toMatchObject({
			status: 303,
			location: provider
		});
		expect(mocks.signInSocial).toHaveBeenCalledWith({
			body: expect.objectContaining({ callbackURL: '/profile' }) as unknown
		});
	});

	it.each(['/login?autoLaunch=0', '/login?error=access_denied'])(
		'shows the login page for %s',
		async (path) => {
			await expect(visit(path)).resolves.toMatchObject({ ssoName: 'PocketID' });
			expect(mocks.signInSocial).not.toHaveBeenCalled();
		}
	);

	it('shows the login page when the provider is unreachable', async () => {
		mocks.signInSocial.mockRejectedValue(new Error('discovery failed'));
		await expect(visit('/login')).resolves.toMatchObject({ ssoName: 'PocketID' });
	});
});
