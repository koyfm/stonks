import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { resolve } from 'node:path';
import * as schema from './schema.ts';

export function openDb(path: string) {
	const client = new Database(path);
	client.pragma('journal_mode = WAL');
	client.pragma('busy_timeout = 5000');
	client.pragma('foreign_keys = ON');
	return drizzle(client, { schema });
}

export function migrateDb(db: ReturnType<typeof openDb>) {
	migrate(db, { migrationsFolder: resolve('drizzle') });
}
