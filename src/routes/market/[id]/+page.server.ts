import { db } from '#lib/server/db/index.ts';
import { attempt, formValues, parse, requireUser } from '#lib/server/forms.ts';
import { getMarketPage } from '#lib/server/markets/queries.ts';
import { availableShares, cancelOrder, placeOrder } from '#lib/server/markets/trading.ts';
import { CancelForm, OrderForm } from '#lib/server/schemas.ts';
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const page = getMarketPage(db, params.id, locals.user?.id);
	if (!page) error(404, 'Market not found');

	const { user } = locals;
	return {
		...page,
		now: new Date(),
		available:
			user && page.market.status === 'open'
				? {
						yes: availableShares(db, params.id, user.id, 'yes'),
						no: availableShares(db, params.id, user.id, 'no')
					}
				: { yes: 0, no: 0 }
	};
};

export const actions: Actions = {
	order: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('order', () =>
			placeOrder(
				db,
				{ ...parse(OrderForm, values), marketId: event.params.id, userId: user.id },
				new Date()
			)
		);
	},
	cancel: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('cancel', () => cancelOrder(db, user.id, parse(CancelForm, values).orderId));
	}
};
