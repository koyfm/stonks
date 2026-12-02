import { claimDaily, UserError } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { requireUser } from '#lib/server/forms.ts';
import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: (event) => {
		const { user } = requireUser(event);
		try {
			claimDaily(db, user.id, new Date());
		} catch (error) {
			if (!(error instanceof UserError)) throw error;
		}
	}
};
