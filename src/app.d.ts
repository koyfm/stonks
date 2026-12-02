import type { getProfile } from '#lib/server/accounts.ts';
import type { Session, User } from 'better-auth';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	const __VERSION__: string;

	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			profile?: ReturnType<typeof getProfile>;
		}
	}
}

export {};
