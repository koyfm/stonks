import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { UserError } from '../accounts.ts';
import * as schema from '../db/schema.ts';
import { snapshot, type Backup, type Row } from './format.ts';

function migrationsUpTo(tag: string, directory: string) {
	cpSync(resolve('drizzle'), directory, { recursive: true });
	const path = join(directory, 'meta/_journal.json');
	const journal = JSON.parse(readFileSync(path, 'utf8')) as { entries: { tag: string }[] };
	const end = journal.entries.findIndex((e) => e.tag === tag);
	journal.entries = journal.entries.slice(0, end + 1);
	writeFileSync(path, JSON.stringify(journal));
	return directory;
}

function toSqlite(value: unknown, type: string) {
	if (value === null || value === undefined) return null;
	if (typeof value === 'boolean') return value ? 1 : 0;
	if (typeof value === 'object') return JSON.stringify(value);
	if (typeof value !== 'string') return value;
	if (type === 'INTEGER') return Date.parse(value);
	if (type === 'BLOB') return Buffer.from(value, 'base64');
	return value;
}

function insertRows(client: Database.Database, data: Record<string, Row[]>) {
	for (const [table, rows] of Object.entries(data)) {
		const tableInfo = client.pragma(`table_info("${table.replaceAll('"', '""')}")`) as {
			name: string;
			type: string;
		}[];
		const columns = new Map(tableInfo.map((c) => [c.name, c.type.toUpperCase()]));
		if (columns.size === 0) throw new UserError(`The backup has an unknown table “${table}”`);
		for (const row of rows) {
			const names = Object.keys(row);
			const unknown = names.find((name) => !columns.has(name));
			if (unknown) throw new UserError(`${table}: unknown column “${unknown}”`);
			const list = names.map((name) => `"${name}"`).join(', ');
			const values = names.map((name) => toSqlite(row[name], columns.get(name)!));
			client
				.prepare(`insert into "${table}" (${list}) values (${names.map(() => '?').join(', ')})`)
				.run(values);
		}
	}
}

export function upgradeBackup(backup: Backup, appVersion: string): Backup {
	const tempDirectory = mkdtempSync(join(tmpdir(), 'stonks-upgrade-'));
	const client = new Database(':memory:');
	try {
		client.pragma('foreign_keys = OFF');
		const db = drizzle(client, { schema });
		migrate(db, { migrationsFolder: migrationsUpTo(backup.meta.schema, tempDirectory) });
		client.transaction(() => insertRows(client, backup.data))();
		migrate(db, { migrationsFolder: resolve('drizzle') });
		const upgraded = snapshot(db, appVersion);
		return { ...upgraded, meta: { ...backup.meta, schema: upgraded.meta.schema } };
	} finally {
		client.close();
		rmSync(tempDirectory, { recursive: true, force: true });
	}
}
