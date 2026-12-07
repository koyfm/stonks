import { closeMarket, expireProposal } from './db.ts';
import { buy, createMarket, expect, test } from './fixtures.ts';

test('a disputed proposal is decided by a resolver', async ({ user }) => {
	const creator = await user('Creator');
	const proposer = await user('Proposer');
	const disputer = await user('Disputer');
	const resolver = await user('Resolver', 'resolver');

	const id = await createMarket(creator.page, 'Will the resolver side with the disputer?');
	await buy(creator.page, 'Yes', 1.02);
	await expect(creator.page.getByText('Bought 2 shares for $1.02')).toBeVisible();
	closeMarket(id);

	await proposer.page.goto(`/market/${id}`);
	await proposer.page.getByRole('button', { name: 'Propose Yes' }).click();
	await expect(proposer.page.getByText(/Becomes final on/)).toBeVisible();

	await disputer.page.goto(`/market/${id}`);
	await disputer.page.getByRole('button', { name: 'Dispute this proposal' }).click();
	await expect(disputer.page.getByRole('alertdialog')).toBeVisible();
	await disputer.page.getByRole('button', { name: 'Dispute', exact: true }).click();
	await expect(disputer.page.getByText('Waiting for a resolver to decide.')).toBeVisible();

	await resolver.page.goto('/disputes');
	await resolver.page
		.getByRole('link', { name: /Will the resolver side with the disputer/ })
		.click();
	await resolver.page.getByRole('button', { name: 'Resolve No' }).click();
	await expect(resolver.page.getByText('Resolved No').first()).toBeVisible();

	await creator.page.reload();
	await expect(creator.page.getByText('Final outcome: No')).toBeVisible();
});

test('an undisputed proposal becomes final after the dispute window', async ({ user }) => {
	const creator = await user('Creator');
	const proposer = await user('Proposer');
	const id = await createMarket(creator.page, 'Will nobody dispute this?');
	closeMarket(id);

	await proposer.page.goto(`/market/${id}`);
	await proposer.page.getByRole('button', { name: 'Propose No' }).click();
	await expect(proposer.page.getByText(/Becomes final on/)).toBeVisible();

	expireProposal(id);
	await proposer.page.reload();
	await expect(proposer.page.getByText('Final outcome: No')).toBeVisible();
	await expect(proposer.page.getByText('No dispute')).toBeVisible();
});

test('nobody can resolve their own market', async ({ user }) => {
	const resolver = await user('Resolver', 'resolver');
	const proposer = await user('Proposer');
	const disputer = await user('Disputer');
	const id = await createMarket(resolver.page, 'Can a resolver judge their own market?');
	closeMarket(id);

	await proposer.page.goto(`/market/${id}`);
	await proposer.page.getByRole('button', { name: 'Propose Yes' }).click();
	await expect(proposer.page.getByText(/Becomes final on/)).toBeVisible();
	await disputer.page.goto(`/market/${id}`);
	await disputer.page.getByRole('button', { name: 'Dispute this proposal' }).click();
	await disputer.page.getByRole('button', { name: 'Dispute', exact: true }).click();
	await expect(disputer.page.getByText('Waiting for a resolver to decide.')).toBeVisible();

	await resolver.page.reload();
	await expect(resolver.page.getByText('Waiting for a resolver to decide.')).toBeVisible();
	await expect(resolver.page.getByRole('button', { name: 'Resolve Yes' })).toHaveCount(0);
});
