import { buy, createMarket, expect, test } from './fixtures.ts';

test('buying shares shows the cost and moves the odds', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will the e2e test pass?');

	await buy(alice.page, 'No', 550);
	await expect(alice.page.getByText('Bought 10 shares for 550')).toBeVisible();

	await bob.page.goto(`/market/${id}`);
	await expect(bob.page.getByRole('button', { name: 'Yes 40%' })).toBeVisible();
	await bob.page.getByLabel('Amount').fill('130');
	await expect(bob.page.locator('#trade-summary')).toContainText('To win');
	await expect(bob.page.locator('#trade-summary')).toContainText('300');
	await expect(bob.page.locator('#trade-summary')).toContainText('Avg. price 41.7');
	await bob.page.getByRole('button', { name: 'Buy Yes' }).click();
	await expect(bob.page.getByText('Bought 3 shares for 125')).toBeVisible();
	await expect(bob.page.getByText('· avg. 41.7')).toBeVisible();

	await bob.page.getByRole('link', { name: 'Portfolio' }).first().click();
	await expect(bob.page.getByRole('link', { name: 'Will the e2e test pass?' })).toBeVisible();
});

test('shares can be sold back', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const id = await createMarket(alice.page, 'Will Bob sell his shares?');
	await buy(alice.page, 'No', 550);

	await bob.page.goto(`/market/${id}`);
	await buy(bob.page, 'Yes', 125);
	await expect(bob.page.getByText('Bought 3 shares for 125')).toBeVisible();

	await bob.page.getByRole('button', { name: 'Sell' }).click();
	await bob.page.getByRole('button', { name: 'Max' }).click();
	await expect(bob.page.locator('#trade-summary')).toContainText('You’ll receive');
	await bob.page.getByRole('button', { name: 'Sell Yes' }).click();
	await expect(bob.page.getByText('Sold 3 shares for 124')).toBeVisible();
	await expect(bob.page.getByText('Your activity')).toBeHidden();
});

test('you cannot buy more than you can afford', async ({ user }) => {
	const alice = await user('Alice');
	await createMarket(alice.page, 'Will Alice overspend?');
	await alice.page.getByRole('button', { name: '+1,000' }).click();
	await alice.page.getByRole('button', { name: '+100', exact: true }).click();
	await expect(alice.page.getByLabel('Amount')).toHaveValue('1100');
	await expect(alice.page.getByText('Not enough credits. You have 1,000.')).toBeVisible();
	await expect(alice.page.getByRole('button', { name: 'Buy Yes' })).toBeDisabled();

	await alice.page.getByLabel('Amount').fill('30');
	await expect(alice.page.getByText('not enough to buy a single share')).toBeVisible();

	await alice.page.getByLabel('Amount').fill('1000');
	await expect(alice.page.locator('#trade-summary')).toContainText('1,700');
	await alice.page.getByLabel('Amount').fill('');
	await expect(alice.page.locator('#trade-summary')).toBeHidden();
});

test('daily credits can be claimed once', async ({ user }) => {
	const { page } = await user('Claimer');
	await page.goto('/');
	await page.getByRole('button', { name: 'Claim daily' }).click();
	await expect(page.getByRole('button', { name: 'Claim daily' })).toBeHidden();
	await expect(page.getByText('1,100').first()).toBeVisible();
});
