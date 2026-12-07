import { createProfile } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { getSettings } from '#lib/server/settings.ts';
import { parseAuthOptions, SSO_PROVIDER_ID } from '#lib/server/sso.ts';
import { building } from '$app/env';
import {
	AUTH_PASSWORD_LOGIN,
	AUTH_RATE_LIMIT,
	BETTER_AUTH_SECRET,
	OIDC_AUTO_LAUNCH,
	OIDC_CLIENT_ID,
	OIDC_CLIENT_SECRET,
	OIDC_ISSUER,
	OIDC_PROVIDER_NAME,
	OIDC_SCOPES,
	ORIGIN
} from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { betterAuth } from 'better-auth/minimal';
import { createAccessControl } from 'better-auth/plugins/access';
import { admin } from 'better-auth/plugins/admin';
import { adminAc, defaultStatements, userAc } from 'better-auth/plugins/admin/access';
import { genericOAuth, type GenericOAuthUserInfo } from 'better-auth/plugins/generic-oauth';
import { sveltekitCookies } from 'better-auth/svelte-kit';

const ac = createAccessControl(defaultStatements);
const roles = {
	user: ac.newRole(userAc.statements),
	resolver: ac.newRole(userAc.statements),
	approver: ac.newRole(userAc.statements),
	admin: ac.newRole(adminAc.statements)
};

export const authOptions = parseAuthOptions({
	AUTH_PASSWORD_LOGIN,
	OIDC_ISSUER,
	OIDC_CLIENT_ID,
	OIDC_CLIENT_SECRET,
	OIDC_PROVIDER_NAME,
	OIDC_SCOPES,
	OIDC_AUTO_LAUNCH
});

const { sso } = authOptions;

export const SIGN_UPS_CLOSED = 'Sign-ups are closed';

function displayName(profile: GenericOAuthUserInfo) {
	if (profile.name) return profile.name;
	if (typeof profile.preferred_username === 'string') return profile.preferred_username;
	return profile.email?.split('@')[0];
}

function ssoPlugins() {
	if (!sso) return [];
	return [
		genericOAuth({
			config: [
				{
					providerId: SSO_PROVIDER_ID,
					name: sso.name,
					discoveryUrl: sso.discoveryUrl,
					clientId: sso.clientId,
					clientSecret: sso.clientSecret,
					scopes: sso.scopes,
					pkce: true,
					mapProfileToUser: (profile) => ({ name: displayName(profile) })
				}
			]
		})
	];
}

export const auth = betterAuth({
	baseURL: ORIGIN,
	secret: building ? crypto.randomUUID().repeat(2) : BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite' }),
	emailAndPassword: { enabled: authOptions.passwordLogin },
	account: {
		accountLinking: {
			trustedProviders: sso ? [SSO_PROVIDER_ID] : [],
			requireLocalEmailVerified: false
		}
	},
	rateLimit: { enabled: AUTH_RATE_LIMIT },
	telemetry: { enabled: false },
	databaseHooks: {
		user: {
			create: {
				before: (user) => {
					if (!getSettings(db).allowSignUp)
						return Promise.reject(new APIError('FORBIDDEN', { message: SIGN_UPS_CLOSED }));
					return Promise.resolve({ data: user });
				},
				after: (user) => Promise.resolve(createProfile(db, user.id))
			}
		}
	},
	plugins: [
		admin({ ac, roles, bannedUserMessage: 'This account has been banned' }),
		...ssoPlugins(),
		sveltekitCookies(getRequestEvent)
	]
});
