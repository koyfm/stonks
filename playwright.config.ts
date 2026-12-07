import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 4173;
const oidcPort = 9400;
const ci = Boolean(process.env.CI);

process.env.E2E_DATABASE_URL ??= join(mkdtempSync(join(tmpdir(), 'stonks-e2e-')), 'e2e.db');

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	projects: [
		{ name: 'app', testIgnore: '**/settings.e2e.ts' },
		{ name: 'settings', testMatch: '**/settings.e2e.ts', dependencies: ['app'], workers: 1 }
	],
	fullyParallel: true,
	forbidOnly: ci,
	retries: ci ? 2 : 0,
	reporter: ci
		? [['github'], ['html', { open: 'never' }]]
		: [['list'], ['html', { open: 'never' }]],
	webServer: [
		{
			command: 'node e2e/oidc-server.ts',
			url: `http://localhost:${oidcPort}/.well-known/openid-configuration`
		},
		{
			command: 'npm run build && npm run preview',
			url: `http://localhost:${port}`,
			env: {
				DATABASE_URL: process.env.E2E_DATABASE_URL,
				ORIGIN: `http://localhost:${port}`,
				BETTER_AUTH_SECRET: 'e2e-only-secret-that-is-long-enough-to-pass',
				AUTH_RATE_LIMIT: 'false',
				OIDC_ISSUER: `http://localhost:${oidcPort}`,
				OIDC_CLIENT_ID: 'stonks-e2e',
				OIDC_CLIENT_SECRET: 'stonks-e2e-secret',
				OIDC_PROVIDER_NAME: 'MockID'
			}
		}
	],
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
		launchOptions: { slowMo: Number(process.env.E2E_SLOWMO) || 0 }
	}
});
