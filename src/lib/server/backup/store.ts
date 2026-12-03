import {
	accessSync,
	constants,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { UserError } from '../accounts.ts';
import type { Db } from '../db/types.ts';
import { getSettings } from '../settings.ts';
import { backupFileName, decodeBackup, encodeBackup, snapshot } from './format.ts';
import { applyImport, prepareImport } from './import.ts';

export type BackupKind = 'auto' | 'manual' | 'pre-import';

export interface StoredBackup {
	name: string;
	kind: BackupKind;
	schema: string;
	size: number;
	createdAt: Date;
}

const HOUR_MS = 3_600_000;
const CHECK_INTERVAL_MS = 15 * 60_000;

const FILE_NAME =
	/^stonks-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(.+)-(auto|manual|pre-import)\.json\.gz$/;

function parseFileName(name: string) {
	const match = FILE_NAME.exec(name);
	if (!match) return null;
	const [, day, hours, minutes, seconds, schema, kind] = match;
	return {
		schema: schema!,
		kind: kind as BackupKind,
		createdAt: new Date(`${day}T${hours}:${minutes}:${seconds}Z`)
	};
}

function storageErrorMessage(error: unknown, action: 'saved' | 'deleted') {
	const reason =
		(error as NodeJS.ErrnoException).code === 'ENOSPC'
			? 'the server is out of disk space'
			: 'the server denied access to the backup storage';
	return `Backups can’t be ${action} because ${reason}.`;
}

export class BackupStore {
	constructor(readonly directory: string) {}

	static besideDatabase(databaseUrl: string) {
		return new BackupStore(join(dirname(resolve(databaseUrl)), 'backups'));
	}

	writeError() {
		try {
			mkdirSync(this.directory, { recursive: true });
			accessSync(this.directory, constants.W_OK);
			return null;
		} catch (error) {
			return storageErrorMessage(error, 'saved');
		}
	}

	list(): StoredBackup[] {
		let names: string[];
		try {
			names = readdirSync(this.directory);
		} catch {
			return [];
		}
		return names
			.flatMap((name) => {
				const parsed = parseFileName(name);
				if (!parsed) return [];
				return [{ name, ...parsed, size: statSync(this.path(name)).size }];
			})
			.sort((a, b) => b.name.localeCompare(a.name));
	}

	read(name: string) {
		return this.has(name) ? readFileSync(this.path(name)) : null;
	}

	create(db: Db, kind: BackupKind, appVersion: string) {
		const backup = snapshot(db, appVersion);
		const name = backupFileName(backup.meta, kind);
		try {
			mkdirSync(this.directory, { recursive: true });
			writeFileSync(this.path(name), encodeBackup(backup), {
				flag: kind === 'manual' ? 'wx' : 'w'
			});
			if (kind !== 'manual') this.prune(kind, getSettings(db).backupKeep);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'EEXIST')
				throw new UserError('A backup was created just now.');
			console.error(`Couldn’t save a backup to ${this.directory}:`, error);
			throw new UserError(storageErrorMessage(error, 'saved'));
		}
		return name;
	}

	delete(name: string) {
		if (!this.has(name)) return false;
		try {
			rmSync(this.path(name));
		} catch (error) {
			console.error(`Couldn’t delete ${name} from ${this.directory}:`, error);
			throw new UserError(storageErrorMessage(error, 'deleted'));
		}
		return true;
	}

	restore(db: Db, bytes: Uint8Array, options: { appVersion: string; actorId: string | null }) {
		const prepared = prepareImport(decodeBackup(bytes), options);
		try {
			this.create(db, 'pre-import', options.appVersion);
		} catch (error) {
			if (!(error instanceof UserError)) throw error;
			throw new UserError(
				`Nothing was imported, because the current data couldn’t be backed up first. ${error.message}`
			);
		}
		applyImport(db, prepared, options.actorId);
		return prepared.meta;
	}

	private path(name: string) {
		return join(this.directory, name);
	}

	private has(name: string) {
		return this.list().some((backup) => backup.name === name);
	}

	private prune(kind: BackupKind, keep: number) {
		const outdated = this.list()
			.filter((backup) => backup.kind === kind)
			.slice(keep);
		for (const backup of outdated) rmSync(this.path(backup.name));
	}
}

export function runScheduledBackup(db: Db, store: BackupStore, appVersion: string, now: Date) {
	const { backupIntervalHours } = getSettings(db);
	if (backupIntervalHours === 0) return null;
	const latest = store.list().find((backup) => backup.kind === 'auto');
	const age = latest ? now.getTime() - latest.createdAt.getTime() : Infinity;
	if (age >= 0 && age < backupIntervalHours * HOUR_MS) return null;
	return store.create(db, 'auto', appVersion);
}

let lastError: { at: Date; message: string } | null = null;

export const lastScheduledBackupError = () => lastError;

const timerKey = Symbol.for('stonks.backupTimer');
const timers = globalThis as { [timerKey]?: NodeJS.Timeout };

export function scheduleBackups(db: Db, store: BackupStore, appVersion: string) {
	const run = () => {
		try {
			runScheduledBackup(db, store, appVersion, new Date());
			lastError = null;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			lastError = { at: new Date(), message };
			console.error(`Automatic backup failed: ${message}`);
		}
	};
	clearInterval(timers[timerKey]);
	run();
	timers[timerKey] = setInterval(run, CHECK_INTERVAL_MS).unref();
}
