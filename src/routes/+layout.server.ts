import { canClaimDaily, getProfile } from '#lib/server/accounts.ts';
import { authOptions } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { portfolioValue } from '#lib/server/markets/queries.ts';
import { countPendingMarkets } from '#lib/server/markets/review.ts';
import { listSeedUsers } from '#lib/server/seed.ts';
import { getSettings } from '#lib/server/settings.ts';
import { dev } from '$app/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const devUsers = dev ? listSeedUsers(db) : [];
	const settings = getSettings(db);
	if (!locals.user) {
		const canSignUp = authOptions.passwordLogin && settings.allowSignUp;
		return { account: null, canSignUp, devUsers, settings };
	}
	const profile = getProfile(db, locals.user.id);
	return {
		account: {
			id: locals.user.id,
			name: locals.user.name,
			balance: profile.balance,
			reputation: profile.reputation,
			access: {
				isAdmin: profile.isAdmin,
				isResolver: profile.isResolver,
				canApprove: profile.canApprove
			},
			pendingMarkets: profile.canApprove ? countPendingMarkets(db) : 0,
			canClaim: canClaimDaily(profile, new Date()),
			portfolio: portfolioValue(db, locals.user.id, profile.balance)
		},
		canSignUp: false,
		devUsers,
		settings
	};
};
