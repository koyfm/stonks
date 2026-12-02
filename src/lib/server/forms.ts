import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import * as v from 'valibot';
import { UserError } from './accounts.ts';

export function requireUser(event: RequestEvent) {
	const { user, profile } = event.locals;
	if (!user || !profile)
		redirect(303, `/login?redirectTo=${encodeURIComponent(event.url.pathname)}`);
	return { user, profile };
}

export function requireAdmin(event: RequestEvent) {
	const account = requireUser(event);
	if (account.profile.role !== 'admin') error(403, 'Only admins can open the admin panel');
	return account;
}

export const textValues = (form: FormData) =>
	Object.fromEntries(
		[...form].filter((entry): entry is [string, string] => typeof entry[1] === 'string')
	);

export const formValues = async (request: Request) => textValues(await request.formData());

export function parse<S extends v.GenericSchema>(schema: S, values: unknown): v.InferOutput<S> {
	const result = v.safeParse(schema, values);
	if (!result.success) throw new UserError(result.issues[0].message);
	return result.output;
}

export function attempt<const A extends string, T>(action: A, fn: () => T) {
	try {
		return { action, value: fn() };
	} catch (error) {
		if (error instanceof UserError) return fail(400, { action, message: error.message });
		throw error;
	}
}

export async function attemptAsync<const A extends string, T>(action: A, fn: () => Promise<T>) {
	try {
		return { action, value: await fn() };
	} catch (error) {
		if (error instanceof UserError || error instanceof APIError)
			return fail(400, { action, message: error.message });
		throw error;
	}
}
