import { buy, createMarket, expect, test } from './fixtures.ts';

test('buying shares shows the cost and moves the odds', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will the e2e test pass?');

	await buy(alice.page, 'No', 5.5);
	await expect(alice.page.getByText('Bought 10 shares for $5.50')).toBeVisible();

	await bob.page.goto(`/market/${id}`);
	await expect(bob.page.getByRole('button', { name: 'Yes 40.1¢' })).toBeVisible();
	await bob.page.getByLabel('Amount').fill('1.30');
	await expect(bob.page.locator('#trade-summary')).toContainText('To win');
	await expect(bob.page.locator('#trade-summary')).toContainText('$3.00');
	await expect(bob.page.locator('#trade-summary')).toContainText('Avg. price 41.7¢');
	await bob.page.getByRole('button', { name: 'Buy Yes' }).click();
	await expect(bob.page.getByText('Bought 3 shares for $1.25')).toBeVisible();
	await expect(bob.page.getByText('· avg. 41.7¢')).toBeVisible();

	await bob.page.getByRole('link', { name: 'Portfolio' }).first().click();
	await expect(bob.page.getByRole('link', { name: 'Will the e2e test pass?' })).toBeVisible();
});

test('shares can be sold back', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will Bob sell his shares?');
	await buy(alice.page, 'No', 5.5);

	await bob.page.goto(`/market/${id}`);
	await buy(bob.page, 'Yes', 1.25);
	await expect(bob.page.getByText('Bought 3 shares for $1.25')).toBeVisible();

	await bob.page.getByRole('button', { name: 'Sell' }).click();
	await bob.page.getByRole('button', { name: 'Max' }).click();
	await expect(bob.page.locator('#trade-summary')).toContainText('You’ll receive');
	await bob.page.getByRole('button', { name: 'Sell Yes' }).click();
	await expect(bob.page.getByText('Sold 3 shares for $1.24')).toBeVisible();
	await expect(bob.page.getByText('Your activity')).toBeHidden();
});

test('you cannot buy more than you can afford', async ({ user }) => {
	const alice = await user('Alice');
	await createMarket(alice.page, 'Will Alice overspend?');
	await alice.page.getByRole('button', { name: '+$10', exact: true }).click();
	await alice.page.getByRole('button', { name: '+$1', exact: true }).click();
	await expect(alice.page.getByLabel('Amount')).toHaveValue('11');
	await expect(alice.page.getByText('Not enough money. You have $10.00.')).toBeVisible();
	await expect(alice.page.getByRole('button', { name: 'Buy Yes' })).toBeDisabled();

	await alice.page.getByLabel('Amount').fill('0.30');
	await expect(alice.page.getByText('not enough to buy a single share')).toBeVisible();

	await alice.page.getByLabel('Amount').fill('10');
	await expect(alice.page.locator('#trade-summary')).toContainText('$17.00');
	await alice.page.getByLabel('Amount').fill('');
	await expect(alice.page.locator('#trade-summary')).toBeHidden();
});

test('daily credits can be claimed once', async ({ user }) => {
	const { page } = await user('Claimer');
	await page.goto('/');
	await page.getByRole('button', { name: 'Claim daily' }).click();
	await expect(page.getByRole('button', { name: 'Claim daily' })).toBeHidden();
	await expect(page.getByText('$11.00').first()).toBeVisible();
});
