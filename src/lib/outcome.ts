import { SHARE_PAYOUT } from '#lib/config.ts';
import type { Outcome } from '#lib/server/db/market.schema.ts';

export const outcomeLabel = (outcome: Outcome) => (outcome === 'yes' ? 'Yes' : 'No');

export const outcomePrice = (outcome: Outcome, price: number) =>
	outcome === 'yes' ? price : SHARE_PAYOUT - price;
