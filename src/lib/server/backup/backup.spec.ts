import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { UserError } from '../accounts.ts';
import { listAudit } from '../admin/audit.ts';
import { account, session, user } from '../db/auth.schema.ts';
import { market, marketImage, profile } from '../db/market.schema.ts';
import { seed } from '../seed.ts';
import { getSettings, updateSettings } from '../settings.ts';
import { addUser, testDb } from '../test-db.ts';
import {
	backupFileName,
	currentSchema,
	decodeBackup,
	encodeBackup,
	migrationTags,
	snapshot,
	type Backup
} from './format.ts';
import { applyImport, prepareImport } from './import.ts';
import { BackupStore, runScheduledBackup } from './store.ts';

const appVersion = '1.2.3';
let source: ReturnType<typeof testDb>;
let backup: Backup;
let admin: string;

const copy = (data: Backup) => JSON.parse(JSON.stringify(data)) as Backup;
const withoutAudit = (data: Backup) => ({ ...data.data, audit: undefined });
const tempDirectory = () => mkdtempSync(join(tmpdir(), 'stonks-backups-'));
const tempStore = () => new BackupStore(tempDirectory());
const addFile = (store: BackupStore, name: string) =>
	writeFileSync(join(store.directory, name), '');

function importInto(target: ReturnType<typeof testDb>, data: unknown, actorId: string | null) {
	applyImport(
		target,
		prepareImport(decodeBackup(Buffer.from(JSON.stringify(data))), { appVersion }),
		actorId
	);
}

beforeAll(async () => {
	source = testDb();
	await seed(source);
	admin = source.select().from(user).get()!.id;
	const { id: marketId } = source.select({ id: market.id }).from(market).get()!;
	source
		.insert(marketImage)
		.values({ marketId, type: 'image/png', data: Buffer.from([1, 2, 3]) })
		.run();
	source.update(account).set({ accessToken: 'secret', refreshToken: 'secret' }).run();
	backup = copy(snapshot(source, appVersion));
});

describe('snapshot', () => {
	it('describes the app and schema it came from', () => {
		expect(backup.meta).toMatchObject({
			format: 'stonks-backup',
			appVersion,
			schema: currentSchema()
		});
	});

	it('uses database column names', () => {
		expect(Object.keys(backup.data.profile![0]!)).toContain('last_claim_day');
	});

	it('leaves out sessions and login tokens', () => {
		expect(backup.data).not.toHaveProperty('session');
		expect(
			backup.data.account!.every((a) => a.access_token === null && a.refresh_token === null)
		).toBe(true);
	});
});

describe('decodeBackup', () => {
	it('reads gzipped and plain files', () => {
		expect(decodeBackup(encodeBackup(backup))).toEqual(backup);
		expect(decodeBackup(Buffer.from(JSON.stringify(backup)))).toEqual(backup);
	});

	it('refuses files that are not backups', () => {
		expect(() => decodeBackup(Buffer.from('hello'))).toThrow('This file is not a stonks backup');
		expect(() => decodeBackup(Buffer.from('{"hello":1}'))).toThrow(
			'This file is not a stonks backup'
		);
	});

	it('names files after their date and schema', () => {
		expect(backupFileName({ ...backup.meta, exportedAt: '2026-12-03T14:05:09.123Z' }, 'auto')).toBe(
			`stonks-2026-12-03T14-05-09-${backup.meta.schema}-auto.json.gz`
		);
	});
});

describe('import', () => {
	it('restores the same data into another database', () => {
		const target = testDb();
		const me = addUser(target, 'someone-else');
		importInto(target, backup, me);

		const restored = copy(snapshot(target, appVersion));
		expect(withoutAudit(restored)).toEqual(withoutAudit(backup));
		expect(target.select().from(marketImage).get()?.data).toEqual(Buffer.from([1, 2, 3]));
		expect(listAudit(target)[0]).toMatchObject({
			action: 'import',
			actor: null,
			details: { note: `stonks ${appVersion}, schema ${backup.meta.schema}` }
		});
	});

	it('logs everyone out', () => {
		const target = testDb();
		const id = addUser(target, 'me');
		target
			.insert(session)
			.values({ id: 's', token: 't', userId: id, expiresAt: new Date(), updatedAt: new Date() })
			.run();
		importInto(target, backup, id);
		expect(target.select().from(session).all()).toEqual([]);
	});

	it('refuses a backup from a newer schema and names both versions', () => {
		const newer = {
			...backup,
			meta: { ...backup.meta, schema: '9999_future', appVersion: '9.0.0' }
		};
		expect(() => prepareImport(newer, { appVersion })).toThrow(UserError);
		expect(() => prepareImport(newer, { appVersion })).toThrow(
			`This backup has database schema 9999_future (made with stonks 9.0.0), which is newer than this server's schema ${currentSchema()} (stonks ${appVersion}).`
		);
	});

	it('upgrades a backup from an older schema', () => {
		const at = '2026-01-01T00:00:00.000Z';
		const old: Backup = {
			meta: { ...backup.meta, schema: '0005_market_pictures', appVersion: '0.5.0' },
			data: {
				user: [
					{
						id: 'old',
						name: 'Old',
						email: 'old@example.com',
						email_verified: false,
						image: null,
						created_at: at,
						updated_at: at
					}
				],
				profile: [
					{ user_id: 'old', role: 'admin', balance: 500, reputation: 10, last_claim_day: null }
				]
			}
		};
		expect(migrationTags()).toContain(old.meta.schema);
		const target = testDb();
		importInto(target, old, null);
		expect(target.select().from(user).get()).toMatchObject({
			id: 'old',
			role: 'admin',
			createdAt: new Date(at)
		});
		expect(target.select().from(profile).get()).toMatchObject({ balance: 500 });
	});

	it('rejects an invalid row without changing anything', () => {
		const target = testDb();
		addUser(target, 'keep');
		const broken = copy(backup);
		broken.data.profile![0]!.balance = 'lots';
		expect(() => importInto(target, broken, null)).toThrow(
			'profile row 1: “balance” has an invalid value'
		);
		expect(target.select().from(profile).all()).toHaveLength(1);
	});

	it('rolls back when the data breaks a constraint', () => {
		const target = testDb();
		addUser(target, 'keep');
		const broken = copy(backup);
		broken.data.profile![0]!.user_id = 'nobody';
		expect(() => importInto(target, broken, null)).toThrow();
		expect(
			target
				.select()
				.from(user)
				.all()
				.map((u) => u.id)
		).toEqual(['keep']);
	});
});

describe('stored backups', () => {
	it('lives next to the database', () => {
		expect(BackupStore.besideDatabase('/data/stonks.db').directory).toBe('/data/backups');
	});

	it('keeps the newest automatic backups and every manual one', () => {
		const store = tempStore();
		updateSettings(source, admin, { ...getSettings(source), backupKeep: 2 });
		for (const second of [1, 2, 3]) {
			const name = `stonks-2026-01-01T00-00-0${second}-${currentSchema()}-auto.json.gz`;
			addFile(store, name);
		}
		for (const second of [1, 2, 3]) {
			const name = `stonks-2026-01-01T00-00-0${second}-${currentSchema()}-manual.json.gz`;
			addFile(store, name);
		}
		store.create(source, 'manual', appVersion);
		store.create(source, 'auto', appVersion);
		updateSettings(source, admin, { ...getSettings(source), backupKeep: 7 });
		const kinds = store.list().map((b) => b.kind);
		expect(kinds.filter((k) => k === 'auto')).toHaveLength(2);
		expect(kinds.filter((k) => k === 'manual')).toHaveLength(4);
	});

	it('refuses a second manual backup in the same second', () => {
		const store = tempStore();
		const name = `stonks-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}-${currentSchema()}-manual.json.gz`;
		addFile(store, name);
		expect(() => store.create(source, 'manual', appVersion)).toThrow(
			'A backup was created just now.'
		);
	});

	it('deletes only listed backups', () => {
		const store = tempStore();
		const name = `stonks-2026-01-01T00-00-01-${currentSchema()}-manual.json.gz`;
		addFile(store, name);
		expect(store.delete('../../etc/passwd')).toBe(false);
		expect(store.delete(name)).toBe(true);
		expect(store.list()).toEqual([]);
	});

	it('only backs up automatically once the interval has passed', () => {
		const store = tempStore();
		const now = new Date();
		const later = new Date(now.getTime() + 25 * 3_600_000);
		expect(runScheduledBackup(source, store, appVersion, now)).not.toBeNull();
		expect(runScheduledBackup(source, store, appVersion, now)).toBeNull();
		expect(runScheduledBackup(source, store, appVersion, later)).not.toBeNull();

		updateSettings(source, admin, { ...getSettings(source), backupIntervalHours: 0 });
		expect(runScheduledBackup(source, tempStore(), appVersion, later)).toBeNull();
		updateSettings(source, admin, { ...getSettings(source), backupIntervalHours: 24 });
	});

	it('saves the current data before restoring', () => {
		const store = tempStore();
		const target = testDb();
		addUser(target, 'before');
		store.restore(target, encodeBackup(backup), { appVersion, actorId: null });
		const [saved] = store.list();
		expect(saved?.kind).toBe('pre-import');
		const previous = decodeBackup(store.read(saved!.name)!);
		expect(previous.data.user!.map((u) => u.id)).toEqual(['before']);
	});

	it('refuses to restore when the current data cannot be saved', () => {
		const blocked = join(tempDirectory(), 'file');
		writeFileSync(blocked, '');
		const store = new BackupStore(join(blocked, 'backups'));
		const target = testDb();
		addUser(target, 'keep');
		expect(store.writeError()).toMatch(
			/^Backups can’t be saved because the server denied access to the backup storage\./
		);
		expect(() =>
			store.restore(target, encodeBackup(backup), { appVersion, actorId: null })
		).toThrow('Nothing was imported, because the current data couldn’t be backed up first.');
		expect(
			target
				.select()
				.from(user)
				.all()
				.map((u) => u.id)
		).toEqual(['keep']);
	});

	it('reports no write error for a writable folder', () => {
		expect(tempStore().writeError()).toBeNull();
	});

	it('only reads files from the backup list', () => {
		expect(tempStore().read('../../etc/passwd')).toBeNull();
	});
});
