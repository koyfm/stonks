import { expect, test } from './fixtures.ts';

const png = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==',
	'base64'
);

test('a market can have a picture', async ({ user }) => {
	const { page } = await user('Painter');
	await page.goto('/create');
	await page
		.getByLabel('Picture')
		.setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
	await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
	await page.getByPlaceholder(/Will it snow/).fill('Will this market have a picture?');
	await page.getByPlaceholder(/This market resolves/).fill('Yes if it does.');
	await page.getByRole('button', { name: 'Create market' }).click();
	await expect(
		page.getByRole('heading', { name: 'Will this market have a picture?' })
	).toBeVisible();

	const id = new URL(page.url()).pathname.replace('/market/', '');
	const image = await page.request.get(`/market/${id}/image`);
	expect(image.headers()['content-type']).toBe('image/webp');
});
