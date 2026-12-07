import { SHARE_PAYOUT } from './config.ts';
import { outcomePrice } from './outcome.ts';
import type { Outcome } from './server/db/market.schema.ts';

export interface Pool {
	yes: number;
	no: number;
	liquidity: number;
}

const EPSILON = 1e-9;

function cost({ yes, no, liquidity: b }: Pool) {
	const top = Math.max(yes, no);
	return top + b * Math.log(Math.exp((yes - top) / b) + Math.exp((no - top) / b));
}

const shift = (pool: Pool, outcome: Outcome, shares: number): Pool => ({
	...pool,
	[outcome]: pool[outcome] + shares
});

export const yesChance = ({ yes, no, liquidity }: Pool) =>
	SHARE_PAYOUT / (1 + Math.exp((no - yes) / liquidity));

export const priceOf = (pool: Pool, outcome: Outcome) => outcomePrice(outcome, yesChance(pool));

export const buyCost = (pool: Pool, outcome: Outcome, shares: number) =>
	Math.ceil((cost(shift(pool, outcome, shares)) - cost(pool)) * SHARE_PAYOUT - EPSILON);

export const sellValue = (pool: Pool, outcome: Outcome, shares: number) =>
	Math.floor((cost(pool) - cost(shift(pool, outcome, -shares))) * SHARE_PAYOUT + EPSILON);

export const maxSubsidy = (liquidity: number) => Math.ceil(liquidity * Math.LN2 * SHARE_PAYOUT);

const MAX_SHARES = 2 ** 40;
const STEPS = 100;

export const roundShares = (shares: number) => Math.round(shares * STEPS) / STEPS;
export const isShareAmount = (shares: number) =>
	Math.abs(shares * STEPS - Math.round(shares * STEPS)) < 1e-6;

export function affordable(pool: Pool, outcome: Outcome, budget: number) {
	if (!(budget > 0)) return 0;
	const fits = (steps: number) => buyCost(pool, outcome, steps / STEPS) <= budget;
	let lo = 0;
	let hi = 1;
	while (hi < MAX_SHARES && fits(hi)) {
		lo = hi;
		hi *= 2;
	}
	while (hi - lo > 1) {
		const mid = Math.floor((lo + hi) / 2);
		if (fits(mid)) lo = mid;
		else hi = mid;
	}
	return lo / STEPS;
}
