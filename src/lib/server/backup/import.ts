import { eq } from 'drizzle-orm';
import { UserError } from '../accounts.ts';
import { record } from '../admin/audit.ts';
import * as schema from '../db/schema.ts';
import type { Db } from '../db/types.ts';
import { decodeTables, migrationTags, type Backup, type BackupMeta } from './format.ts';
import { upgradeBackup } from './upgrade.ts';

export interface PreparedImport {
	meta: BackupMeta;
	tables: ReturnType<typeof decodeTables>;
}

export function prepareImport(
	backup: Backup,
	{ appVersion, schemas = migrationTags() }: { appVersion: string; schemas?: string[] }
): PreparedImport {
	const { meta } = backup;
	const current = schemas.at(-1)!;
	const index = schemas.indexOf(meta.schema);
	if (index === -1)
		throw new UserError(
			`This backup has database schema ${meta.schema} (made with stonks ${meta.appVersion}), ` +
				`which is newer than this server's schema ${current} (stonks ${appVersion}).`
		);
	const upToDate = index === schemas.length - 1 ? backup : upgradeBackup(backup, appVersion);
	return { meta, tables: decodeTables(upToDate) };
}

export function applyImport(db: Db, { meta, tables }: PreparedImport, actorId: string | null) {
	db.transaction(
		(tx) => {
			tx.delete(schema.verification).run();
			tx.delete(schema.session).run();
			for (const { table } of tables.toReversed()) tx.delete(table).run();
			for (const { table, rows } of tables)
				for (const row of rows) tx.insert(table).values(row).run();

			const actor =
				actorId &&
				tx
					.select({ id: schema.user.id })
					.from(schema.user)
					.where(eq(schema.user.id, actorId))
					.get();
			record(tx, {
				actorId: actor ? actor.id : null,
				action: 'import',
				details: {
					label: 'Imported data',
					note: `stonks ${meta.appVersion}, schema ${meta.schema}`
				}
			});
		},
		{ behavior: 'immediate' }
	);
}
