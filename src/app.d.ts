import type { profile } from '#lib/server/db/market.schema.ts';
import type { Session, User } from 'better-auth';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	const __VERSION__: string;

	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			profile?: typeof profile.$inferSelect;
		}
	}
}

export {};
