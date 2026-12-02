import { UserError } from '#lib/server/accounts.ts';
import { auth } from '#lib/server/auth.ts';
import { formValues, parse } from '#lib/server/forms.ts';
import { safeRedirect } from '#lib/server/redirect.ts';
import { SignInForm, SignUpForm } from '#lib/server/schemas.ts';
import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import type { Actions, PageServerLoad } from './$types';

const target = (url: URL) => safeRedirect(url.searchParams.get('redirectTo'), url);

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, target(url));
};

const failure = (mode: 'signIn' | 'signUp', error: unknown) => {
	if (error instanceof UserError || error instanceof APIError)
		return fail(400, { mode, message: error.message || 'Something went wrong' });
	throw error;
};

export const actions: Actions = {
	signIn: async ({ request, url }) => {
		const values = await formValues(request);
		try {
			await auth.api.signInEmail({ body: parse(SignInForm, values) });
		} catch (error) {
			return failure('signIn', error);
		}
		redirect(303, target(url));
	},
	signUp: async ({ request, url }) => {
		const values = await formValues(request);
		try {
			await auth.api.signUpEmail({ body: parse(SignUpForm, values) });
		} catch (error) {
			return failure('signUp', error);
		}
		redirect(303, target(url));
	}
};
