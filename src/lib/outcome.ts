import type { Outcome } from '#lib/server/db/market.schema.ts';

export const outcomeLabel = (outcome: Outcome) => (outcome === 'yes' ? 'Yes' : 'No');
