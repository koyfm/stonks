import { auth, authOptions } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { attempt, formValues, parse, requireUser } from '#lib/server/forms.ts';
import { getPortfolio } from '#lib/server/markets/queries.ts';
import { cancelOrder } from '#lib/server/markets/trading.ts';
import { CancelForm } from '#lib/server/schemas.ts';
import { SSO_PROVIDER_ID } from '#lib/server/sso.ts';
import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import type { Actions, PageServerLoad } from './$types';

const ACCOUNT_TAB = '/profile?tab=account';

async function logins(headers: Headers) {
	const accounts = await auth.api.listUserAccounts({ headers });
	return {
		password: accounts.some((a) => a.providerId === 'credential'),
		sso: accounts.find((a) => a.providerId === SSO_PROVIDER_ID)
	};
}

const accountFailure = (accountError: string) => fail(400, { accountError });

function apiFailure(error: unknown, fallback: string) {
	if (error instanceof APIError) return accountFailure(error.message || fallback);
	throw error;
}

export const load: PageServerLoad = async (event) => {
	const { user } = requireUser(event);
	const { password, sso } = await logins(event.request.headers);
	return {
		...getPortfolio(db, user.id),
		email: user.email,
		hasPassword: password,
		sso: authOptions.sso && { name: authOptions.sso.name, connected: Boolean(sso) }
	};
};

export const actions: Actions = {
	cancel: async (event) => {
		const { user } = requireUser(event);
		const values = await formValues(event.request);
		return attempt('cancel', () => cancelOrder(db, user.id, parse(CancelForm, values).orderId));
	},
	connect: async (event) => {
		requireUser(event);
		const { headers } = event.request;
		const { password, sso } = await logins(headers);
		if (!authOptions.sso || !password || sso) return accountFailure('You cannot connect SSO');

		let location: string;
		try {
			({ url: location } = await auth.api.linkSocialAccount({
				headers,
				body: { provider: SSO_PROVIDER_ID, callbackURL: ACCOUNT_TAB, errorCallbackURL: ACCOUNT_TAB }
			}));
		} catch (error) {
			return apiFailure(error, 'Could not connect SSO');
		}
		redirect(303, location, { external: true });
	},
	disconnect: async (event) => {
		requireUser(event);
		const { headers } = event.request;
		const { password, sso } = await logins(headers);
		if (!password || !sso) return accountFailure('You cannot disconnect SSO');

		try {
			await auth.api.unlinkAccount({ headers, body: { accountId: sso.id } });
		} catch (error) {
			return apiFailure(error, 'Could not disconnect SSO');
		}
		redirect(303, ACCOUNT_TAB);
	}
};
