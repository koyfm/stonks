import { markPending } from './db.ts';
import { createMarket, expect, test } from './fixtures.ts';

test('an approver approves a pending market', async ({ user }) => {
	const creator = await user('Proposer');
	const approver = await user('Reviewer', 'approver');
	const other = await user('Outsider');
	const question = `Will the review pass ${crypto.randomUUID().slice(0, 6)}?`;
	const id = await createMarket(creator.page, question);
	markPending(id);

	await creator.page.reload();
	await expect(creator.page.getByText('This market is awaiting approval.')).toBeVisible();
	expect((await other.page.goto(`/market/${id}`))?.status()).toBe(404);

	await approver.page.goto('/approvals');
	await approver.page.getByRole('link', { name: question }).click();
	await approver.page.getByRole('button', { name: 'Approve' }).click();
	await expect(approver.page.getByRole('button', { name: /^Yes/ })).toBeVisible();

	expect((await other.page.goto(`/market/${id}`))?.status()).toBe(200);
});

test('an approver rejects a pending market with a reason', async ({ user }) => {
	const creator = await user('Hopeful');
	const approver = await user('Critic', 'approver');
	const question = `Will the review fail ${crypto.randomUUID().slice(0, 6)}?`;
	const id = await createMarket(creator.page, question);
	markPending(id);

	await approver.page.goto(`/market/${id}`);
	await approver.page.getByLabel('Rejection reason').fill('Duplicate question');
	await approver.page.getByRole('button', { name: 'Reject' }).click();
	await expect(approver.page.getByText('This market was rejected.')).toBeVisible();

	await creator.page.reload();
	await expect(creator.page.getByText('Reason: Duplicate question')).toBeVisible();
});

test('only approvers can open the approvals page', async ({ user }) => {
	const { page } = await user('Curious');
	expect((await page.goto('/approvals'))?.status()).toBe(403);
});
