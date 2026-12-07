import { balance } from './db.ts';
import { expect, openUser, PASSWORD, test } from './fixtures.ts';

test('only admins can open the admin panel', async ({ user }) => {
	const { page } = await user('Nosy');
	const response = await page.goto('/admin');
	expect(response?.status()).toBe(403);
	await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('an admin manages access, credits and reputation', async ({ user }) => {
	const admin = await user('Chief', 'admin');
	const member = await user('Member');
	await openUser(admin, member);

	await admin.page.getByLabel('Resolver').check();
	await admin.page.getByLabel('Approver').check();
	await admin.page.getByRole('button', { name: 'Save' }).first().click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Access\s*None\s*Resolver, Approver/ })
	).toBeVisible();
	await member.page.goto('/');
	await expect(member.page.getByRole('link', { name: 'Disputes' })).toBeVisible();
	await expect(member.page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);

	await admin.page.getByLabel('Amount').fill('-2.50');
	await admin.page.getByRole('button', { name: 'Apply' }).click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Balance\s*−\$2\.50/ })
	).toBeVisible();
	expect(balance(member.id)).toBe(750);

	await admin.page.getByLabel('Reputation').fill('3');
	await admin.page.getByRole('button', { name: 'Save' }).last().click();
	await expect(
		admin.page.getByRole('listitem').filter({ hasText: /Reputation\s*\d+\s*3/ })
	).toBeVisible();

	await admin.page.getByRole('link', { name: 'Audit log' }).click();
	const memberLink = admin.page.locator(`a[href="/admin/users/${member.id}"]`);
	await expect(
		admin.page.getByRole('row').filter({ has: memberLink, hasText: /Balance\s*−\$2\.50/ })
	).toBeVisible();
});

test('a banned user is signed out and cannot sign in', async ({ user }) => {
	const admin = await user('Warden', 'admin');
	const troll = await user('Troll');
	await troll.page.goto('/profile');
	await expect(troll.page.getByRole('button', { name: 'Positions' })).toBeVisible();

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
	await expect(troll.page).toHaveURL('/profile');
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

test('an admin filters users by access', async ({ user }) => {
	const admin = await user('Warden', 'admin');
	const approver = await user('Gatekeeper', 'approver');
	const member = await user('Bystander');
	const { page } = admin;
	await page.goto('/admin');
	await page.getByLabel('Filter by access').selectOption('Approvers');
	await expect(page).toHaveURL(/access=canApprove/);
	const row = (u: { id: string }) => page.locator(`a[href="/admin/users/${u.id}"]`);
	await expect(row(approver)).toBeVisible();
	await expect(row(admin)).toBeVisible();
	await expect(row(member)).toHaveCount(0);
});
