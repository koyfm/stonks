import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 4173;
const ci = Boolean(process.env.CI);

process.env.E2E_DATABASE_URL ??= join(mkdtempSync(join(tmpdir(), 'stonks-e2e-')), 'e2e.db');

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	forbidOnly: ci,
	retries: ci ? 2 : 0,
	reporter: ci
		? [['github'], ['html', { open: 'never' }]]
		: [['list'], ['html', { open: 'never' }]],
	webServer: {
		command: 'npm run build && npm run preview',
		url: `http://localhost:${port}`,
		env: {
			DATABASE_URL: process.env.E2E_DATABASE_URL,
			ORIGIN: `http://localhost:${port}`,
			BETTER_AUTH_SECRET: 'e2e-only-secret-that-is-long-enough-to-pass',
			AUTH_RATE_LIMIT: 'off'
		}
	},
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
		launchOptions: { slowMo: Number(process.env.E2E_SLOWMO) || 0 }
	}
});
