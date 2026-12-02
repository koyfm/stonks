import { PASSWORD, expect, test } from './fixtures.ts';

test('sign up, log out and log back in', async ({ page }) => {
	const email = `newbie-${crypto.randomUUID()}@example.com`;
	await page.goto('/login?mode=signUp');
	await page.getByPlaceholder('Name').fill('Newbie');
	await page.getByPlaceholder('Email').fill(email);
	await page.getByPlaceholder('Password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Sign up' }).click();
	await expect(page.getByTitle('Newbie')).toBeVisible();

	await page.getByTitle('Newbie').click();
	await page.getByRole('menuitem', { name: 'Log out' }).click();
	await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

	await page.goto('/login');
	await page.getByPlaceholder('Email').fill(email);
	await page.getByPlaceholder('Password').fill('wrong password');
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page.getByText(/invalid email or password/i)).toBeVisible();

	await page.getByPlaceholder('Password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page.getByTitle('Newbie')).toBeVisible();
});

test('protected pages send you to log in and back', async ({ page, user }) => {
	await page.goto('/portfolio');
	await expect(page).toHaveURL('/login?redirectTo=%2Fportfolio');

	const { email } = await user('Returning');
	await page.getByPlaceholder('Email').fill(email);
	await page.getByPlaceholder('Password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page).toHaveURL('/portfolio');
});

test('login ignores redirects to other sites', async ({ page, user }) => {
	const { email } = await user('Careful');
	await page.goto('/login?redirectTo=' + encodeURIComponent('/\\evil.example'));
	await page.getByPlaceholder('Email').fill(email);
	await page.getByPlaceholder('Password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page).toHaveURL('/');
});

test('only resolvers can see disputes', async ({ user }) => {
	const { page } = await user('Regular');
	const response = await page.goto('/disputes');
	expect(response?.status()).toBe(403);

	const resolver = await user('Judge', 'resolver');
	await resolver.page.goto('/disputes');
	await expect(resolver.page.getByRole('heading', { name: 'Disputes' })).toBeVisible();
});

test('the dev user switcher does not exist in production', async ({ page }) => {
	expect((await page.goto('/switch-user'))?.status()).toBe(404);
	const response = await page.request.post('/switch-user', {
		form: { email: 'alice@stonks.test' },
		headers: { origin: new URL(page.url()).origin }
	});
	expect(response.status()).toBe(404);
});
