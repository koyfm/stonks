import { DATABASE_URL } from '$app/env/private';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

const client = new Database(DATABASE_URL);

export const db = drizzle(client, { schema });
