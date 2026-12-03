import { db } from '#lib/server/db/index.ts';
import { attempt, formValues, parse, requireUser } from '#lib/server/forms.ts';
import { getPortfolio } from '#lib/server/markets/queries.ts';
import { cancelOrder } from '#lib/server/markets/trading.ts';
import { CancelForm } from '#lib/server/schemas.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const { user } = requireUser(event);
	return { ...getPortfolio(db, user.id), email: user.email };
};

export const actions: Actions = {
	cancel: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('cancel', () => cancelOrder(db, user.id, parse(CancelForm, values).orderId));
	}
};
