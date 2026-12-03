import { getTableColumns, getTableName, type Column, type Table } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as v from 'valibot';
import { UserError } from '../accounts.ts';
import * as schema from '../db/schema.ts';
import type { Db } from '../db/types.ts';

const FORMAT = 'stonks-backup';
const FORMAT_VERSION = 1;

const backupTables: Table[] = [
	schema.user,
	schema.account,
	schema.profile,
	schema.setting,
	schema.market,
	schema.marketImage,
	schema.order,
	schema.trade,
	schema.position,
	schema.resolution,
	schema.ledger,
	schema.audit
];

const secretColumns: Record<string, string[]> = {
	account: [
		'access_token',
		'refresh_token',
		'id_token',
		'access_token_expires_at',
		'refresh_token_expires_at'
	]
};

export type Row = Record<string, unknown>;

const Meta = v.object({
	format: v.literal(FORMAT),
	formatVersion: v.literal(FORMAT_VERSION, 'This backup format is not supported'),
	appVersion: v.string(),
	schema: v.string(),
	exportedAt: v.string()
});

const BackupSchema = v.object({
	meta: Meta,
	data: v.record(v.string(), v.array(v.record(v.string(), v.unknown())))
});

export type BackupMeta = v.InferOutput<typeof Meta>;
export type Backup = v.InferOutput<typeof BackupSchema>;

export function migrationTags() {
	const journal = JSON.parse(readFileSync(resolve('drizzle/meta/_journal.json'), 'utf8')) as {
		entries: { tag: string }[];
	};
	return journal.entries.map((e) => e.tag);
}

export const currentSchema = () => migrationTags().at(-1)!;

const encoders: Record<string, (value: never) => unknown> = {
	date: (value: Date) => value.toISOString(),
	buffer: (value: Buffer) => value.toString('base64')
};

const invalid = Symbol('invalid');
const passthrough = (value: unknown) => value;

const decoders: Record<string, (value: unknown) => unknown> = {
	date: (value) =>
		typeof value === 'string' && !isNaN(Date.parse(value)) ? new Date(value) : invalid,
	buffer: (value) => (typeof value === 'string' ? Buffer.from(value, 'base64') : invalid),
	string: (value) => (typeof value === 'string' ? value : invalid),
	number: (value) => (typeof value === 'number' && Number.isFinite(value) ? value : invalid),
	boolean: (value) => (typeof value === 'boolean' ? value : invalid)
};

function encodeRow(row: Row, columns: Record<string, Column>, secrets: string[] = []) {
	return Object.fromEntries(
		Object.entries(columns).map(([key, column]) => {
			const value = row[key];
			if (value === null || value === undefined || secrets.includes(column.name))
				return [column.name, null];
			const encode = encoders[column.dataType];
			return [column.name, encode ? encode(value as never) : value];
		})
	);
}

export function snapshot(db: Db, appVersion: string): Backup {
	return db.transaction((tx) => ({
		meta: {
			format: FORMAT,
			formatVersion: FORMAT_VERSION,
			appVersion,
			schema: currentSchema(),
			exportedAt: new Date().toISOString()
		},
		data: Object.fromEntries(
			backupTables.map((table) => {
				const name = getTableName(table);
				const columns = getTableColumns(table);
				const rows = tx.select().from(table).all() as Row[];
				return [name, rows.map((row) => encodeRow(row, columns, secretColumns[name]))];
			})
		)
	}));
}

function decodeRow(row: Row, columns: Record<string, Column>, where: string) {
	const byName = new Map(Object.entries(columns).map(([key, column]) => [column.name, key]));
	const unknown = Object.keys(row).find((name) => !byName.has(name));
	if (unknown) throw new UserError(`${where}: unknown column “${unknown}”`);
	return Object.fromEntries(
		Object.entries(columns).map(([key, column]) => {
			const value = row[column.name];
			if (value === null || value === undefined) {
				if (column.notNull && !column.hasDefault)
					throw new UserError(`${where}: “${column.name}” is missing`);
				return [key, value === null && !column.notNull ? null : undefined];
			}
			const decoded = (decoders[column.dataType] ?? passthrough)(value);
			const allowed = column.enumValues;
			if (decoded === invalid || (allowed?.length && !allowed.includes(decoded as string)))
				throw new UserError(`${where}: “${column.name}” has an invalid value`);
			return [key, decoded];
		})
	);
}

export function decodeTables(backup: Backup) {
	const known = new Set(backupTables.map(getTableName));
	const unknown = Object.keys(backup.data).find((name) => !known.has(name));
	if (unknown) throw new UserError(`The backup has an unknown table “${unknown}”`);
	return backupTables.map((table) => {
		const name = getTableName(table);
		const columns = getTableColumns(table);
		const rows = backup.data[name] ?? [];
		return { table, rows: rows.map((row, i) => decodeRow(row, columns, `${name} row ${i + 1}`)) };
	});
}

function validateBackup(file: unknown): Backup {
	if (!v.is(v.object({ meta: v.object({ format: v.literal(FORMAT) }) }), file))
		throw new UserError('This file is not a stonks backup');
	const parsed = v.safeParse(BackupSchema, file);
	if (!parsed.success) throw new UserError(parsed.issues[0].message);
	return parsed.output;
}

const isGzip = (bytes: Uint8Array) => bytes[0] === 0x1f && bytes[1] === 0x8b;

export function decodeBackup(bytes: Uint8Array): Backup {
	let json: unknown;
	try {
		const text = Buffer.from(isGzip(bytes) ? gunzipSync(bytes) : bytes).toString('utf8');
		json = JSON.parse(text);
	} catch {
		throw new UserError('This file is not a stonks backup');
	}
	return validateBackup(json);
}

export const encodeBackup = (backup: Backup) => gzipSync(JSON.stringify(backup));

export function backupFileName(meta: BackupMeta, kind: string) {
	const stamp = meta.exportedAt.slice(0, 19).replaceAll(':', '-');
	return `stonks-${stamp}-${meta.schema}-${kind}.json.gz`;
}
