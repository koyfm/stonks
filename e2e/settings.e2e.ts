import { expect, openUser, test } from './fixtures.ts';

test('an admin changes settings', async ({ user }) => {
	const admin = await user('Tuner', 'admin');
	await admin.page.goto('/admin/settings');
	await expect(admin.page.getByRole('button', { name: 'Save settings' })).toBeDisabled();
	await admin.page.getByLabel('Starting reputation').fill('12');
	await expect(admin.page.getByText('Unsaved · was 10')).toBeVisible();
	await expect(admin.page.getByText('1 unsaved change')).toBeVisible();
	await admin.page.getByRole('button', { name: 'Save settings' }).click();
	await expect(admin.page.getByText('Settings saved.')).toBeVisible();
	await expect(admin.page.getByText(/Unsaved/)).toHaveCount(0);

	const newcomer = await user('Newcomer');
	await openUser(admin, newcomer);
	await expect(admin.page.getByLabel('Reputation')).toHaveValue('12');

	await admin.page.goto('/admin/settings');
	await admin.page.getByRole('button', { name: 'Reset to defaults' }).click();
	await expect(admin.page.getByLabel('Starting reputation')).toHaveValue('10');
	await expect(admin.page.getByText('Unsaved · was 12')).toBeVisible();
	await admin.page.getByRole('button', { name: 'Save settings' }).click();
	await expect(admin.page.getByText('Settings saved.')).toBeVisible();
	await expect(admin.page.getByRole('button', { name: 'Reset to defaults' })).toHaveCount(0);
});
