import type { SettingUnit } from './settings.ts';

export type AuditDetails =
	| { label: string; from: number | string; to: number | string; unit?: SettingUnit }
	| { label: string; amount: number; unit: SettingUnit }
	| { label: string; note?: string };
