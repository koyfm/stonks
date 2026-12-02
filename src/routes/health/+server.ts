import { db } from '#lib/server/db/index.ts';
import { sql } from 'drizzle-orm';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	db.get(sql`select 1`);
	return Response.json({ status: 'ok', version: __VERSION__ });
};
