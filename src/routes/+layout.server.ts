import { canClaimDaily, getProfile } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { portfolioValue } from '#lib/server/markets/queries.ts';
import { listSeedUsers } from '#lib/server/seed.ts';
import { dev } from '$app/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const devUsers = dev ? listSeedUsers(db) : [];
	if (!locals.user) return { account: null, devUsers };
	const profile = getProfile(db, locals.user.id);
	return {
		account: {
			id: locals.user.id,
			name: locals.user.name,
			balance: profile.balance,
			reputation: profile.reputation,
			role: profile.role,
			canClaim: canClaimDaily(profile, new Date()),
			portfolio: portfolioValue(db, locals.user.id, profile.balance)
		},
		devUsers
	};
};
