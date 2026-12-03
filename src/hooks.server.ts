import { ensureProfile } from '#lib/server/accounts.ts';
import { auth } from '#lib/server/auth.ts';
import { backupStore } from '#lib/server/backup/server.ts';
import { scheduleBackups } from '#lib/server/backup/store.ts';
import { db } from '#lib/server/db/index.ts';
import { runMigrations } from '#lib/server/db/migrate.ts';
import { acceptExpiredProposals } from '#lib/server/markets/resolution.ts';
import { building } from '$app/env';
import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { svelteKitHandler } from 'better-auth/svelte-kit';

if (!building) runMigrations();

export const init: ServerInit = () => {
	if (!building) scheduleBackups(db, backupStore, __VERSION__);
};

export const handle: Handle = async ({ event, resolve }) => {
	if (!building) acceptExpiredProposals(db, new Date());

	const session = await auth.api.getSession({ headers: event.request.headers });
	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
		event.locals.profile = ensureProfile(db, session.user.id);
	}

	if (!event.locals.user && event.route.id?.startsWith('/(app)/'))
		redirect(303, `/login?redirectTo=${encodeURIComponent(event.url.pathname + event.url.search)}`);

	return svelteKitHandler({ event, resolve, auth, building });
};
