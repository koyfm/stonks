import { db } from '#lib/server/db/index.ts';
import { requireUser } from '#lib/server/forms.ts';
import { listPendingMarkets } from '#lib/server/markets/review.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const { profile } = requireUser(event);
	if (!profile.canApprove) error(403, 'Only approvers can see markets awaiting approval');
	return { markets: listPendingMarkets(db) };
};
