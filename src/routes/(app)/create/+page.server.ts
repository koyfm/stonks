import { UserError } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { formValues, parse, requireUser } from '#lib/server/forms.ts';
import { createMarket } from '#lib/server/markets/queries.ts';
import { MarketForm } from '#lib/server/schemas.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);

		let id: string;
		try {
			id = createMarket(db, { creatorId: user.id, ...parse(MarketForm, values) }, new Date());
		} catch (error) {
			if (error instanceof UserError) return fail(400, { message: error.message, values });
			throw error;
		}
		redirect(303, `/market/${id}`);
	}
};
