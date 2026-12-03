export interface AuthEnv {
	OIDC_ISSUER?: string;
	OIDC_CLIENT_ID?: string;
	OIDC_CLIENT_SECRET?: string;
	OIDC_PROVIDER_NAME?: string;
	OIDC_SCOPES?: string;
	OIDC_AUTO_LAUNCH?: string;
	AUTH_PASSWORD_LOGIN?: string;
}

export interface SsoConfig {
	name: string;
	discoveryUrl: string;
	clientId: string;
	clientSecret: string;
	scopes: string[];
	autoLaunch: boolean;
}

export interface AuthOptions {
	sso: SsoConfig | null;
	passwordLogin: boolean;
}

export const SSO_PROVIDER_ID = 'oidc';

const isOn = (value: string | undefined) => value?.trim().toLowerCase() === 'on';

const WELL_KNOWN = '/.well-known/openid-configuration';

export function discoveryUrl(issuer: string) {
	const base = issuer.replace(/\/+$/, '');
	if (base.endsWith(WELL_KNOWN)) return base;
	return base + WELL_KNOWN;
}

function parseSso(env: AuthEnv): SsoConfig | null {
	const issuer = env.OIDC_ISSUER?.trim();
	const clientId = env.OIDC_CLIENT_ID?.trim();
	const clientSecret = env.OIDC_CLIENT_SECRET?.trim();

	if (!issuer && !clientId && !clientSecret) return null;
	if (!issuer || !clientId || !clientSecret)
		throw new Error('OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET must all be set');

	return {
		name: env.OIDC_PROVIDER_NAME?.trim() || 'SSO',
		discoveryUrl: discoveryUrl(issuer),
		clientId,
		clientSecret,
		scopes: (env.OIDC_SCOPES?.trim() || 'openid profile email').split(/[\s,]+/),
		autoLaunch: isOn(env.OIDC_AUTO_LAUNCH)
	};
}

export function parseAuthOptions(env: AuthEnv): AuthOptions {
	const sso = parseSso(env);
	const passwordLogin = env.AUTH_PASSWORD_LOGIN?.trim().toLowerCase() !== 'off';
	if (!passwordLogin && !sso)
		throw new Error('AUTH_PASSWORD_LOGIN=off requires OIDC to be configured');

	return { sso, passwordLogin };
}
