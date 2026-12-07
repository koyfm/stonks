import { parseFlag } from '#lib/flag.ts';
import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';

const required = (name: string) => (value: string | undefined) => {
	if (value) return value;
	if (building) return '';
	throw new Error(`${name} is not set`);
};

const optional = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'The database connection string.',
		schema: required('DATABASE_URL')
	},
	ORIGIN: {
		description: 'The app origin (base URL), e.g. `http://localhost:5173`.',
		schema: required('ORIGIN')
	},
	BETTER_AUTH_SECRET: {
		description:
			'Secret used to sign tokens. For production use 32 characters generated with high entropy. See [Better Auth installation](https://www.better-auth.com/docs/installation).',
		schema: required('BETTER_AUTH_SECRET')
	},
	AUTH_RATE_LIMIT: {
		description:
			'Set to `false` to disable rate limiting of logins and sign-ups, e.g. for e2e tests.',
		schema: (value: string | undefined) => parseFlag('AUTH_RATE_LIMIT', value, true)
	},
	AUTH_PASSWORD_LOGIN: {
		description:
			'Set to `false` to disable email and password login. Requires OIDC to be configured.',
		schema: optional
	},
	OIDC_ISSUER: {
		description:
			'Issuer URL of an OpenID Connect provider (PocketID, Authentik, Keycloak, ...) to enable SSO login.',
		schema: optional
	},
	OIDC_CLIENT_ID: { description: 'OIDC client ID.', schema: optional },
	OIDC_CLIENT_SECRET: { description: 'OIDC client secret.', schema: optional },
	OIDC_PROVIDER_NAME: {
		description: 'Name shown on the login button, e.g. `PocketID`. Defaults to `SSO`.',
		schema: optional
	},
	OIDC_AUTO_LAUNCH: {
		description:
			'Set to `true` to skip the login page and go straight to the OIDC provider. Open `/login?autoLaunch=0` to get the login page.',
		schema: optional
	},
	OIDC_SCOPES: {
		description: 'Space separated scopes. Defaults to `openid profile email`.',
		schema: optional
	}
});
