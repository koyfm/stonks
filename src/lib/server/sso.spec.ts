import { describe, expect, it } from 'vitest';
import { discoveryUrl, parseAuthOptions } from './sso.ts';

const oidc = {
	OIDC_ISSUER: 'https://id.example.com/',
	OIDC_CLIENT_ID: 'stonks',
	OIDC_CLIENT_SECRET: 'secret'
};

describe('parseAuthOptions', () => {
	it('defaults to password login only', () => {
		expect(parseAuthOptions({})).toEqual({ sso: null, passwordLogin: true });
	});

	it('enables SSO with defaults', () => {
		expect(parseAuthOptions(oidc)).toEqual({
			passwordLogin: true,
			sso: {
				name: 'SSO',
				discoveryUrl: 'https://id.example.com/.well-known/openid-configuration',
				clientId: 'stonks',
				clientSecret: 'secret',
				scopes: ['openid', 'profile', 'email'],
				autoLaunch: false
			}
		});
	});

	it('reads name and scopes', () => {
		const { sso } = parseAuthOptions({
			...oidc,
			OIDC_PROVIDER_NAME: 'PocketID',
			OIDC_SCOPES: 'openid email groups'
		});
		expect(sso?.name).toBe('PocketID');
		expect(sso?.scopes).toEqual(['openid', 'email', 'groups']);
	});

	it('can auto-launch SSO', () => {
		expect(parseAuthOptions({ ...oidc, OIDC_AUTO_LAUNCH: 'true' }).sso?.autoLaunch).toBe(true);
	});

	it('rejects a partial OIDC config', () => {
		expect(() => parseAuthOptions({ OIDC_ISSUER: oidc.OIDC_ISSUER })).toThrow(/must all be set/);
	});

	it('can disable password login when SSO is configured', () => {
		expect(parseAuthOptions({ ...oidc, AUTH_PASSWORD_LOGIN: '0' }).passwordLogin).toBe(false);
	});

	it('refuses to disable password login without SSO', () => {
		expect(() => parseAuthOptions({ AUTH_PASSWORD_LOGIN: 'false' })).toThrow(/requires OIDC/);
	});
});

describe('discoveryUrl', () => {
	it.each([
		['https://id.example.com', 'https://id.example.com/.well-known/openid-configuration'],
		[
			'https://kc.example.com/realms/main/',
			'https://kc.example.com/realms/main/.well-known/openid-configuration'
		],
		[
			'https://ak.example.com/application/o/stonks/.well-known/openid-configuration',
			'https://ak.example.com/application/o/stonks/.well-known/openid-configuration'
		]
	])('%s', (issuer, expected) => {
		expect(discoveryUrl(issuer)).toBe(expected);
	});

	it('rejects flags other than true, false, 1 or 0', () => {
		expect(() => parseAuthOptions({ ...oidc, OIDC_AUTO_LAUNCH: 'on' })).toThrow(
			/true, false, 1 or 0/
		);
	});
});
