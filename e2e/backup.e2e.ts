import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { expect, test } from './fixtures.ts';

test('an admin backs up, downloads and previews backups', async ({ user }) => {
	const admin = await user('Archivist', 'admin');
	const { page } = admin;
	await page.goto('/admin/data');

	await page.getByRole('button', { name: 'Create backup' }).click();
	await expect(page.getByText('Backup saved.')).toBeVisible();
	await expect(page.getByText('Manual', { exact: true }).first()).toBeVisible();

	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('link', { name: 'Download' }).first().click()
	]);
	expect(download.suggestedFilename()).toMatch(/^stonks-[\dT-]+-\w+-manual\.json\.gz$/);
	const file = await readFile(await download.path());
	const backup = JSON.parse(gunzipSync(file).toString()) as {
		meta: { schema: string; appVersion: string };
		data: { user: { email: string }[] };
	};
	expect(backup.data.user.map((u) => u.email)).toContain(admin.email);

	const rows = page.getByRole('listitem').filter({ hasText: 'Manual' });
	const before = await rows.count();
	await rows
		.first()
		.getByRole('button', { name: /^Delete backup/ })
		.click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete backup' }).click();
	await expect(page.getByText('Backup deleted.')).toBeVisible();
	await expect(rows).toHaveCount(before - 1);

	const input = page.locator('input[type=file]');
	const dialog = page.getByRole('alertdialog');

	await input.setInputFiles({
		name: 'current.json.gz',
		mimeType: 'application/gzip',
		buffer: file
	});
	await expect(dialog.getByText('Import backup?')).toBeVisible();
	await expect(dialog.getByText(`schema ${backup.meta.schema}`)).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Replace all data' })).toBeEnabled();
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).toHaveCount(0);

	const future = { ...backup, meta: { ...backup.meta, schema: '9999_future' } };
	await input.setInputFiles({
		name: 'future.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(future))
	});
	await expect(dialog.getByText('From a newer version')).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Replace all data' })).toHaveCount(0);
	await dialog.getByRole('button', { name: 'Close' }).click();

	await input.setInputFiles({
		name: 'x.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{}')
	});
	await expect(dialog.getByText('This file isn’t a stonks backup.')).toBeVisible();
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(dialog).toHaveCount(0);
});
