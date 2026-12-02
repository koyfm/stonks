import { auth } from '#lib/server/auth.ts';
import { formValues, parse } from '#lib/server/forms.ts';
import { safeRedirect } from '#lib/server/redirect.ts';
import { SwitchUserForm } from '#lib/server/schemas.ts';
import { SEED_DOMAIN, SEED_PASSWORD } from '#lib/server/seed.ts';
import { dev } from '$app/env';
import { error, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (!dev) error(404, 'Not found');
	redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ request, url }) => {
		if (!dev) error(404, 'Not found');
		const { email, redirectTo } = parse(SwitchUserForm, await formValues(request));
		if (!email.endsWith(`@${SEED_DOMAIN}`)) error(400, 'Only seeded users can be switched to');
		await auth.api.signInEmail({ body: { email, password: SEED_PASSWORD } });
		redirect(303, safeRedirect(redirectTo ?? null, url));
	}
};
