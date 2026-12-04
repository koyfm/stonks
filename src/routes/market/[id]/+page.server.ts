import { db } from '#lib/server/db/index.ts';
import { attempt, formValues, parse, requireUser } from '#lib/server/forms.ts';
import { cancelMarket, deleteMarket } from '#lib/server/markets/admin.ts';
import { getMarketPage } from '#lib/server/markets/queries.ts';
import {
	canDecide,
	decideDispute,
	disputeResolution,
	proposeResolution
} from '#lib/server/markets/resolution.ts';
import { availableShares, cancelOrder, placeOrder } from '#lib/server/markets/trading.ts';
import { CancelForm, OrderForm, OutcomeForm } from '#lib/server/schemas.ts';
import { error, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const page = getMarketPage(db, params.id, locals.user?.id);
	if (!page) error(404, 'Market not found');

	const { user, profile } = locals;
	return {
		...page,
		now: new Date(),
		isAdmin: Boolean(profile?.isAdmin),
		available:
			user && page.market.status === 'open'
				? {
						yes: availableShares(db, params.id, user.id, 'yes'),
						no: availableShares(db, params.id, user.id, 'no')
					}
				: { yes: 0, no: 0 },
		canDecide: Boolean(
			user &&
			profile &&
			page.resolution?.status === 'disputed' &&
			canDecide(profile.isResolver, user.id, page.resolution, page.market)
		)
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
	},
	propose: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('propose', () =>
			proposeResolution(
				db,
				{ ...parse(OutcomeForm, values), marketId: event.params.id, userId: user.id },
				new Date()
			)
		);
	},
	dispute: (event) => {
		const { user } = requireUser(event);
		return attempt('dispute', () =>
			disputeResolution(db, { marketId: event.params.id, userId: user.id }, new Date())
		);
	},
	cancelMarket: (event) => {
		const { user } = requireUser(event);
		return attempt('admin', () =>
			cancelMarket(db, { marketId: event.params.id, userId: user.id }, new Date())
		);
	},
	deleteMarket: (event) => {
		const { user } = requireUser(event);
		const result = attempt('admin', () =>
			deleteMarket(db, { marketId: event.params.id, userId: user.id })
		);
		if ('status' in result) return result;
		redirect(303, '/');
	},
	decide: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('decide', () =>
			decideDispute(
				db,
				{ ...parse(OutcomeForm, values), marketId: event.params.id, userId: user.id },
				new Date()
			)
		);
	}
};
