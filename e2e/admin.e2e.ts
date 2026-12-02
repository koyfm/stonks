import { balance } from './db.ts';
import { expect, placeLimit, test } from './fixtures.ts';

test('an admin can cancel a market and everyone is refunded', async ({ user }) => {
	const admin = await user('Boss', 'admin');
	const trader = await user('Trader');
	await trader.page.goto('/create');
	await trader.page.getByPlaceholder(/Will it snow/).fill('Will the admin cancel this?');
	await trader.page.getByPlaceholder(/This market resolves/).fill('Yes if it does.');
	await trader.page.getByRole('button', { name: 'Create market' }).click();
	await placeLimit(trader.page, 'Yes', 40, 5);
	await expect(trader.page.getByText('5 shares placed on the book.')).toBeVisible();
	expect(balance(trader.id)).toBe(800);

	await admin.page.goto(trader.page.url());
	await admin.page.getByRole('button', { name: 'Cancel market' }).click();
	await admin.page.getByRole('alertdialog').getByRole('button', { name: 'Cancel market' }).click();
	await expect(admin.page.getByText('Cancelled').first()).toBeVisible();
	expect(balance(trader.id)).toBe(1000);

	await admin.page.getByRole('button', { name: 'Delete market' }).click();
	await admin.page.getByRole('alertdialog').getByRole('button', { name: 'Delete market' }).click();
	await expect(admin.page).toHaveURL('/');
	expect((await trader.page.reload())?.status()).toBe(404);
});

test('regular users do not see admin controls', async ({ user }) => {
	const { page } = await user('Regular');
	await page.goto('/create');
	await page.getByPlaceholder(/Will it snow/).fill('Can I delete this?');
	await page.getByPlaceholder(/This market resolves/).fill('Yes if it does.');
	await page.getByRole('button', { name: 'Create market' }).click();
	await expect(page.getByRole('heading', { name: 'Can I delete this?' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Delete market' })).toHaveCount(0);
});
