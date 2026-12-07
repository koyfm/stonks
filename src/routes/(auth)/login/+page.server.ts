import { UserError } from '#lib/server/accounts.ts';
import { auth, authOptions, SIGN_UPS_CLOSED } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { formValues, parse } from '#lib/server/forms.ts';
import { safeRedirect } from '#lib/server/redirect.ts';
import { SignInForm, SignUpForm } from '#lib/server/schemas.ts';
import { getSettings } from '#lib/server/settings.ts';
import { SSO_PROVIDER_ID } from '#lib/server/sso.ts';
import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import type { Actions, PageServerLoad } from './$types';

const target = (url: URL) => safeRedirect(url.searchParams.get('redirectTo'), url);

async function ssoUrl(url: URL) {
	const result = await auth.api.signInSocial({
		body: { provider: SSO_PROVIDER_ID, callbackURL: target(url), errorCallbackURL: '/login' }
	});
	return result.url;
}

function shouldAutoLaunch(url: URL) {
	if (!authOptions.sso?.autoLaunch) return false;
	if (url.searchParams.has('error')) return false;
	return url.searchParams.get('autoLaunch') !== '0';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, target(url));

	if (shouldAutoLaunch(url)) {
		const location = await ssoUrl(url).catch(() => undefined);
		if (location) redirect(303, location, { external: true });
	}

	return {
		ssoName: authOptions.sso?.name,
		passwordLogin: authOptions.passwordLogin,
		canSignUp: authOptions.passwordLogin && getSettings(db).allowSignUp
	};
};

type Mode = 'signIn' | 'signUp';

const formError = (status: number, mode: Mode, message: string) => fail(status, { mode, message });

const failure = (mode: Mode, error: unknown) => {
	if (error instanceof UserError || error instanceof APIError)
		return formError(400, mode, error.message || 'Something went wrong');
	throw error;
};

const passwordDisabled = (mode: Mode) => formError(403, mode, 'Password login is disabled');

export const actions: Actions = {
	signIn: async ({ request, url }) => {
		if (!authOptions.passwordLogin) return passwordDisabled('signIn');
		const values = await formValues(request);
		try {
			await auth.api.signInEmail({ body: parse(SignInForm, values) });
		} catch (error) {
			return failure('signIn', error);
		}
		redirect(303, target(url));
	},
	signUp: async ({ request, url }) => {
		if (!authOptions.passwordLogin) return passwordDisabled('signUp');
		if (!getSettings(db).allowSignUp) return formError(403, 'signUp', SIGN_UPS_CLOSED);
		const values = await formValues(request);
		try {
			await auth.api.signUpEmail({ body: parse(SignUpForm, values) });
		} catch (error) {
			return failure('signUp', error);
		}
		redirect(303, target(url));
	},
	sso: async ({ url }) => {
		if (!authOptions.sso) return formError(404, 'signIn', 'SSO is not configured');
		let location: string | undefined;
		try {
			location = await ssoUrl(url);
		} catch (error) {
			return failure('signIn', error);
		}
		if (!location) return formError(500, 'signIn', 'Could not start SSO login');
		redirect(303, location, { external: true });
	}
};
