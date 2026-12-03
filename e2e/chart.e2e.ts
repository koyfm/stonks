import { createMarket, expect, placeLimit, test } from './fixtures.ts';

test('the price chart shows the traded price over time', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob');
	const question = 'Will the chart show the trade?';
	const id = await createMarket(alice.page, question);
	await expect(alice.page.getByText('No trades yet')).toBeVisible();

	await placeLimit(alice.page, 'Yes', 70, 5);
	await expect(alice.page.getByText('5 shares placed on the book.')).toBeVisible();

	await bob.page.goto(`/market/${id}`);
	await placeLimit(bob.page, 'No', 30, 5);
	await expect(bob.page.getByText(/Filled 5 shares/)).toBeVisible();

	await bob.page.reload();
	const chart = bob.page.getByTestId('price-chart');
	await expect(chart).toBeVisible();
	await expect(async () => {
		await chart.hover({ position: { x: 100 + Math.random() * 100, y: 100 } });
		await expect(bob.page.getByText(/^70% · /)).toBeVisible({ timeout: 1000 });
	}).toPass();

	await bob.page.getByRole('button', { name: '1H' }).click();
	await expect(bob.page.getByRole('button', { name: '1H' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	await bob.page.goto('/');
	const card = bob.page.getByRole('article').filter({ hasText: question });
	await expect(card.locator('svg path').first()).toBeVisible();
});
