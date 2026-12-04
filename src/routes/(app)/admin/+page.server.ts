import { accessFields, type Access } from '#lib/access.ts';
import { listUsers } from '#lib/server/admin/users.ts';
import { db } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

const isAccessKey = (value: string | null): value is keyof Access =>
	value !== null && Object.hasOwn(accessFields, value);

export const load: PageServerLoad = ({ url }) => {
	const q = url.searchParams.get('q') ?? '';
	const requested = url.searchParams.get('access');
	const access = isAccessKey(requested) ? requested : undefined;
	return { q, access, users: listUsers(db, q, access) };
};
