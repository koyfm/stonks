import { createProfile } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { building } from '$app/env';
import { AUTH_RATE_LIMIT, BETTER_AUTH_SECRET, ORIGIN } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth } from 'better-auth/minimal';
import { sveltekitCookies } from 'better-auth/svelte-kit';

export const auth = betterAuth({
	baseURL: ORIGIN,
	secret: building ? crypto.randomUUID().repeat(2) : BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite' }),
	emailAndPassword: { enabled: true },
	rateLimit: { enabled: AUTH_RATE_LIMIT },
	telemetry: { enabled: false },
	databaseHooks: {
		user: {
			create: {
				after: (user) => Promise.resolve(createProfile(db, user.id))
			}
		}
	},
	plugins: [sveltekitCookies(getRequestEvent)]
});
