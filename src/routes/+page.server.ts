import { db } from '#lib/server/db/index.ts';
import { listMarkets } from '#lib/server/markets/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url, locals }) => {
	const tab: 'active' | 'resolved' =
		url.searchParams.get('tab') === 'resolved' ? 'resolved' : 'active';
	const query = url.searchParams.get('q')?.trim().toLowerCase() ?? '';
	const markets = listMarkets(db, tab, locals.user?.id).filter((m) =>
		m.question.toLowerCase().includes(query)
	);
	return { tab, query, markets, now: new Date() };
};
