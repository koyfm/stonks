import { db } from '#lib/server/db/index.ts';
import { getMarketPage } from '#lib/server/markets/queries.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const page = getMarketPage(db, params.id);
	if (!page) error(404, 'Market not found');
	return { ...page, now: new Date() };
};
