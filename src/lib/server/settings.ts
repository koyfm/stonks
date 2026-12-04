import { DEFAULT_SETTINGS, type SettingKey, type Settings } from '#lib/config.ts';
import { settingFields } from '#lib/settings.ts';
import { eq } from 'drizzle-orm';
import { record } from './admin/audit.ts';
import { setting } from './db/market.schema.ts';
import type { Db } from './db/types.ts';

const keys = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

const fromStored = (key: SettingKey, value: number) =>
	typeof DEFAULT_SETTINGS[key] === 'boolean' ? value === 1 : value;

const auditValue = (value: Settings[SettingKey]) =>
	typeof value === 'boolean' ? (value ? 'On' : 'Off') : value;

export function getSettings(db: Db): Settings {
	const stored = new Map(
		db
			.select()
			.from(setting)
			.all()
			.map((s) => [s.key, s.value])
	);
	return Object.fromEntries(
		keys.map((k) => {
			const value = stored.get(k);
			return [k, value === undefined ? DEFAULT_SETTINGS[k] : fromStored(k, value)];
		})
	) as Settings;
}

export function updateSettings(db: Db, actorId: string, values: Settings) {
	db.transaction(
		(tx) => {
			const current = getSettings(tx);
			for (const key of keys) {
				const value = values[key];
				if (value === current[key]) continue;
				if (value === DEFAULT_SETTINGS[key]) tx.delete(setting).where(eq(setting.key, key)).run();
				else
					tx.insert(setting)
						.values({ key, value: Number(value) })
						.onConflictDoUpdate({ target: setting.key, set: { value: Number(value) } })
						.run();
				const field = settingFields[key];
				record(tx, {
					actorId,
					action: 'settings',
					details: {
						label: field.label,
						from: auditValue(current[key]),
						to: auditValue(value),
						unit: 'unit' in field ? field.unit : undefined
					}
				});
			}
		},
		{ behavior: 'immediate' }
	);
}
