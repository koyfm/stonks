import type { LedgerKind } from './server/db/market.schema.ts';

export const ledgerReasons: Record<LedgerKind, string> = {
	signup: 'Welcome bonus',
	daily: 'Daily credits',
	order_hold: 'Limit order placed',
	order_release: 'Limit order released',
	trade: 'Trade',
	payout: 'Winnings',
	bond_hold: 'Resolution bond',
	bond_return: 'Bond returned',
	bond_reward: 'Dispute reward',
	refund: 'Market cancelled',
	admin_adjust: 'Adjusted by an admin'
};
