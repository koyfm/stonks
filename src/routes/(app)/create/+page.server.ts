import { UserError } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { parse, requireUser, textValues } from '#lib/server/forms.ts';
import { readImage, saveMarketImage } from '#lib/server/markets/images.ts';
import { createMarket } from '#lib/server/markets/queries.ts';
import { MarketForm } from '#lib/server/schemas.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const { user } = requireUser(event);
		const form = await event.request.formData();
		const values = textValues(form);

		let id: string;
		try {
			const image = await readImage(form.get('image'));
			id = db.transaction(
				(tx) => {
					const id = createMarket(
						tx,
						{ creatorId: user.id, ...parse(MarketForm, values) },
						new Date()
					);
					if (image) saveMarketImage(tx, id, image);
					return id;
				},
				{ behavior: 'immediate' }
			);
		} catch (error) {
			if (error instanceof UserError) return fail(400, { message: error.message, values });
			throw error;
		}
		redirect(303, `/market/${id}`);
	}
};
