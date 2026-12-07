import { auth, authOptions } from '#lib/server/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		redirect(303, authOptions.sso?.autoLaunch ? '/login?autoLaunch=0' : '/');
	}
};
