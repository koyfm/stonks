import { db } from '#lib/server/db/index.ts';
import { requireUser } from '#lib/server/forms.ts';
import { listDisputes } from '#lib/server/markets/queries.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const { profile } = requireUser(event);
	if (profile.role === 'user') error(403, 'Only resolvers can see disputes');
	return { disputes: listDisputes(db) };
};
