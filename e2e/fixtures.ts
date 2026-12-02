import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { setRole } from './db.ts';

export const PASSWORD = 'correct horse battery';

export interface User {
	id: string;
	name: string;
	email: string;
	page: Page;
}

type Role = 'user' | 'resolver' | 'admin';

export const test = base.extend<{
	blockInternet: (context: BrowserContext) => Promise<unknown>;
	user: (name: string, role?: Role) => Promise<User>;
}>({
	blockInternet: async ({ baseURL }, use) => {
		const { origin } = new URL(baseURL!);
		const external: string[] = [];
		await use((context) =>
			context.route('**', (route) => {
				const url = route.request().url();
				if (new URL(url).origin === origin) return route.continue();
				external.push(url);
				return route.abort('internetdisconnected');
			})
		);
		expect(external, 'the app must not load anything from the internet').toEqual([]);
	},
	context: async ({ context, blockInternet }, use) => {
		await blockInternet(context);
		await use(context);
	},
	user: async ({ browser, baseURL, blockInternet }, use) => {
		const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
		await use(async (name, role = 'user') => {
			const context = await browser.newContext();
			contexts.push(context);
			await blockInternet(context);
			const email = `${name.toLowerCase()}-${crypto.randomUUID()}@example.com`;
			const response = await context.request.post('/api/auth/sign-up/email', {
				data: { name, email, password: PASSWORD },
				headers: { origin: baseURL! }
			});
			expect(response.ok(), await response.text()).toBe(true);
			const { user } = (await response.json()) as { user: { id: string } };
			setRole(user.id, role);
			return { id: user.id, name, email, page: await context.newPage() };
		});
		await Promise.all(contexts.map((c) => c.close()));
	}
});

export { expect };

export async function createMarket(page: Page, question: string) {
	await page.goto('/create');
	await page.getByPlaceholder(/Will it snow/).fill(question);
	await page.getByPlaceholder(/This market resolves/).fill('Resolves Yes if it happens.');
	await page.getByLabel('Closing date').fill('2099-01-01');
	await page.getByRole('button', { name: 'Create market' }).click();
	await expect(page.getByRole('heading', { name: question })).toBeVisible();
	return new URL(page.url()).pathname.replace('/market/', '');
}

export async function placeLimit(page: Page, outcome: 'Yes' | 'No', price: number, shares: number) {
	await page.getByRole('button', { name: new RegExp(`^${outcome}`) }).click();
	await page.getByRole('combobox', { name: 'Order type' }).click();
	await page.getByRole('option', { name: 'Limit' }).click();
	await page.getByLabel('Limit price').fill(String(price));
	await page.getByLabel('Shares').fill(String(shares));
	await page.getByRole('button', { name: `Buy ${outcome}` }).click();
}
