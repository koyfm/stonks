import { accountsFor, balance } from './db.ts';
import { expect, test, type SsoIdentity } from './fixtures.ts';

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
	await page.goto('/portfolio');
	await expect(page).toHaveURL('/login?redirectTo=%2Fportfolio');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page).toHaveURL('/portfolio');
});

test('SSO does not take over an existing password account', async ({ page, ssoIdentity, user }) => {
	const existing = await user('Ssoexisting');
	await ssoIdentity({ sub: crypto.randomUUID(), email: existing.email, name: 'Intruder' });
	await page.goto('/login');
	await page.getByRole('button', { name: 'Continue with MockID' }).click();
	await expect(page.getByText(/account with this email already exists/)).toBeVisible();
	expect(accountsFor(existing.email).map((a) => a.providerId)).toEqual(['credential']);
});
