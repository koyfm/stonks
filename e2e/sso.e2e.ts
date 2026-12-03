import { accountsFor, balance } from './db.ts';
import { expect, ssoCookie, test, type SsoIdentity } from './fixtures.ts';

const identity = (name: string): SsoIdentity => ({
	sub: crypto.randomUUID(),
	email: `${name.toLowerCase()}-${crypto.randomUUID()}@example.com`,
	name
});

test('first SSO login creates an account with credits', async ({ page, ssoIdentity }) => {
	const me = identity('Ssofirst');
	await ssoIdentity(me);
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByTitle('Ssofirst')).toBeVisible();

	const accounts = accountsFor(me.email);
	expect(accounts.map((a) => a.providerId)).toEqual(['oidc']);
	expect(balance(accounts[0]!.userId)).toBeGreaterThan(0);
});

test('logging in again reuses the account', async ({ page, ssoIdentity }) => {
	const me = identity('Ssoagain');
	await ssoIdentity(me);
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByTitle('Ssoagain')).toBeVisible();

	await page.context().clearCookies();
	await ssoIdentity(me);
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByTitle('Ssoagain')).toBeVisible();
	expect(accountsFor(me.email)).toHaveLength(1);
});

test('SSO login returns to the requested page', async ({ page, ssoIdentity }) => {
	await ssoIdentity(identity('Ssoredirect'));
	await page.goto('/profile');
	await expect(page).toHaveURL('/login?redirectTo=%2Fprofile');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page).toHaveURL('/profile');
});

test('SSO does not take over an existing password account', async ({ page, ssoIdentity, user }) => {
	const existing = await user('Ssoexisting');
	await ssoIdentity({ sub: crypto.randomUUID(), email: existing.email, name: 'Intruder' });
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByText(/account with this email already exists/)).toBeVisible();
	expect(accountsFor(existing.email).map((a) => a.providerId)).toEqual(['credential']);
});

test('a password user connects SSO from their profile', async ({ user }) => {
	const me = await user('Ssoconnect');
	const sso = { sub: crypto.randomUUID(), email: me.email, name: 'X' };
	await me.page.context().addCookies([ssoCookie(sso)]);
	await me.page.goto('/profile?tab=account');
	await me.page.getByRole('button', { name: 'Connect MockID' }).click();
	await expect(me.page.getByText('Connected')).toBeVisible();
	expect(accountsFor(me.email).map((a) => a.providerId)).toEqual(['credential', 'oidc']);

	await me.page.context().clearCookies();
	await me.page.context().addCookies([ssoCookie(sso)]);
	await me.page.goto('/login');
	await me.page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(me.page.getByTitle('Ssoconnect')).toBeVisible();
});

test('a password user disconnects SSO', async ({ user }) => {
	const me = await user('Ssodisconnect');
	await me.page.context().addCookies([ssoCookie({ ...identity('X'), email: me.email })]);
	await me.page.goto('/profile?tab=account');
	await me.page.getByRole('button', { name: 'Connect MockID' }).click();
	await me.page.getByRole('button', { name: 'Disconnect' }).click();
	await expect(me.page.getByRole('button', { name: 'Connect MockID' })).toBeVisible();
	expect(accountsFor(me.email).map((a) => a.providerId)).toEqual(['credential']);
});

test('connecting SSO requires a matching email', async ({ user }) => {
	const me = await user('Ssomismatch');
	await me.page.context().addCookies([ssoCookie(identity('Someoneelse'))]);
	await me.page.goto('/profile?tab=account');
	await me.page.getByRole('button', { name: 'Connect MockID' }).click();
	await expect(me.page.getByText(/must match your account email/)).toBeVisible();
	expect(accountsFor(me.email).map((a) => a.providerId)).toEqual(['credential']);
});

test('SSO-only users cannot connect, disconnect or set a password', async ({
	page,
	ssoIdentity
}) => {
	await ssoIdentity(identity('Ssoonly'));
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByTitle('Ssoonly')).toBeVisible();
	await page.goto('/profile?tab=account');
	await expect(page.getByText('Connected')).toBeVisible();
	await expect(page.getByText('Not set')).toBeVisible();
	await expect(page.getByRole('button', { name: /connect/i })).toHaveCount(0);

	const response = await page.request.post('/profile?/disconnect', {
		form: {},
		headers: { origin: new URL(page.url()).origin, 'x-sveltekit-action': 'true' }
	});
	expect(await response.json()).toMatchObject({ type: 'failure', status: 400 });
});
