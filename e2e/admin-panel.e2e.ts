import { balance } from './db.ts';
import { expect, PASSWORD, test, type User } from './fixtures.ts';

async function openUser(admin: User, target: User) {
	await admin.page.goto(`/admin?q=${encodeURIComponent(target.email)}`);
	await admin.page.getByRole('link', { name: target.name, exact: true }).click();
	await expect(admin.page.getByRole('heading', { name: target.name })).toBeVisible();
}

test('only admins can open the admin panel', async ({ user }) => {
	const { page } = await user('Nosy');
	const response = await page.goto('/admin');
	expect(response?.status()).toBe(403);
	await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('an admin manages roles, credits and reputation', async ({ user }) => {
	const admin = await user('Chief', 'admin');
	const member = await user('Member');
	await openUser(admin, member);

	await admin.page.getByLabel('Role').selectOption('resolver');
	await admin.page.getByRole('button', { name: 'Save' }).first().click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Role\s*user\s*resolver/ })
	).toBeVisible();
	await member.page.goto('/');
	await expect(member.page.getByRole('link', { name: 'Disputes' })).toBeVisible();

	await admin.page.getByLabel('Amount').fill('-250');
	await admin.page.getByRole('button', { name: 'Apply' }).click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Credits\s*−250/ })
	).toBeVisible();
	expect(balance(member.id)).toBe(750);

	await admin.page.getByLabel('Reputation').fill('3');
	await admin.page.getByRole('button', { name: 'Save' }).last().click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Reputation\s*10\s*3/ })
	).toBeVisible();

	await admin.page.getByRole('link', { name: 'Audit log' }).click();
	await expect(admin.page.getByRole('row', { name: /Credits\s*−250/ })).toContainText('Member');
});

test('a banned user is signed out and cannot sign in', async ({ user }) => {
	const admin = await user('Warden', 'admin');
	const troll = await user('Troll');
	await troll.page.goto('/portfolio');
	await expect(troll.page.getByText('Open orders')).toBeVisible();

	await openUser(admin, troll);
	await admin.page.getByPlaceholder('Reason (optional)').fill('spam');
	await admin.page.getByRole('button', { name: 'Ban' }).click();
	await expect(admin.page.getByText('Reason: spam')).toBeVisible();

	await troll.page.reload();
	await expect(troll.page).toHaveURL(/\/login/);
	await troll.page.getByPlaceholder('Email').fill(troll.email);
	await troll.page.getByPlaceholder('Password').fill(PASSWORD);
	await troll.page.getByRole('button', { name: 'Log in' }).click();
	await expect(troll.page.getByText('This account has been banned')).toBeVisible();

	await admin.page.getByRole('button', { name: 'Unban' }).click();
	await troll.page.getByRole('button', { name: 'Log in' }).click();
	await expect(troll.page).toHaveURL('/portfolio');
});

test('an admin deletes an unused account', async ({ user }) => {
	const admin = await user('Janitor', 'admin');
	const spare = await user('Spare');
	await openUser(admin, spare);
	await admin.page.getByRole('button', { name: 'Delete' }).click();
	await admin.page.getByRole('alertdialog').getByRole('button', { name: 'Delete account' }).click();
	await expect(admin.page).toHaveURL('/admin');
	await admin.page.goto(`/admin?q=${encodeURIComponent(spare.email)}`);
	await expect(admin.page.getByText('No users found.')).toBeVisible();
});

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

test('an admin bans and unbans from the user list', async ({ user }) => {
	const admin = await user('Bouncer', 'admin');
	const guest = await user('Guest');
	await admin.page.goto(`/admin?q=${encodeURIComponent(guest.email)}`);
	await admin.page.getByRole('button', { name: 'Ban' }).click();
	await admin.page.getByRole('alertdialog').getByPlaceholder('Reason (optional)').fill('rude');
	await admin.page.getByRole('button', { name: 'Ban user' }).click();
	await expect(admin.page.getByText('Banned', { exact: true })).toBeVisible();
	await expect(admin.page).toHaveURL(/\/admin\?q=/);

	await admin.page.getByRole('button', { name: 'Unban' }).click();
	await expect(admin.page.getByText('Banned', { exact: true })).toHaveCount(0);
	await expect(admin.page.getByRole('button', { name: 'Ban' })).toBeVisible();
});
