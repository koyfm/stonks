import { createMarket, expect, placeLimit, test } from './fixtures.ts';

test('a market order fills against a resting limit order', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will the e2e test pass?');

	await placeLimit(alice.page, 'Yes', 60, 10);
	await expect(alice.page.getByText('10 shares placed on the book.')).toBeVisible();

	await bob.page.goto(`/market/${id}`);
	await bob.page.getByRole('button', { name: /^No/ }).click();
	await expect(bob.page.getByRole('button', { name: 'No 40' })).toBeVisible();
	await bob.page.getByLabel('Amount').fill('200');
	await expect(bob.page.getByText('To win')).toBeVisible();
	await bob.page.getByRole('button', { name: 'Buy No' }).click();
	await expect(bob.page.getByText('Filled 5 shares for 200.')).toBeVisible();
	await expect(bob.page.getByText('· avg. 40.0')).toBeVisible();

	await bob.page.getByRole('link', { name: 'Portfolio' }).first().click();
	await expect(bob.page.getByRole('link', { name: 'Will the e2e test pass?' })).toBeVisible();
});

test('limit orders can be cancelled and cannot cross your own', async ({ user }) => {
	const alice = await user('Alice');
	await createMarket(alice.page, 'Will Alice cancel her order?');

	await placeLimit(alice.page, 'Yes', 40, 5);
	await expect(alice.page.getByText('5 shares placed on the book.')).toBeVisible();

	await placeLimit(alice.page, 'No', 70, 5);
	await expect(alice.page.getByText('would trade against one of your own orders')).toBeVisible();

	await alice.page.getByRole('button', { name: 'Cancel' }).click();
	await expect(alice.page.getByText('Your activity')).toBeHidden();
});

test('shares can be sold back', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will Bob sell his shares?');
	await placeLimit(alice.page, 'No', 50, 10);

	await bob.page.goto(`/market/${id}`);
	await bob.page.getByLabel('Amount').fill('150');
	await bob.page.getByRole('button', { name: 'Buy Yes' }).click();
	await expect(bob.page.getByText('Filled 3 shares for 150.')).toBeVisible();

	await placeLimit(alice.page, 'Yes', 45, 10);
	await bob.page.reload();
	await bob.page.getByRole('button', { name: 'Sell' }).click();
	await bob.page.getByRole('button', { name: 'Max' }).click();
	await bob.page.getByRole('button', { name: 'Sell Yes' }).click();
	await expect(bob.page.getByText('Filled 3 shares for 135.')).toBeVisible();
});

test('daily credits can be claimed once', async ({ user }) => {
	const { page } = await user('Claimer');
	await page.goto('/');
	await page.getByRole('button', { name: 'Claim daily' }).click();
	await expect(page.getByRole('button', { name: 'Claim daily' })).toBeHidden();
	await expect(page.getByText('1,100').first()).toBeVisible();
});
