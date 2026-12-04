import type { SettingKey, Settings } from './config.ts';

export type SettingUnit = 'credits' | 'hours' | 'reputation' | 'backups';

interface NumberField {
	label: string;
	hint: string;
	min: number;
	unit: SettingUnit;
}

interface ToggleField {
	label: string;
	hint: string;
}

export type SettingField<K extends SettingKey> = Settings[K] extends boolean
	? ToggleField
	: NumberField;

export const settingFields: { [K in SettingKey]: SettingField<K> } = {
	startingBalance: {
		label: 'Starting balance',
		hint: 'Credits for new accounts',
		min: 0,
		unit: 'credits'
	},
	dailyCredit: {
		label: 'Daily credit',
		hint: 'Credits users can claim once a day',
		min: 0,
		unit: 'credits'
	},
	resolutionBond: {
		label: 'Resolution bond',
		hint: 'Put up to propose or dispute an outcome',
		min: 0,
		unit: 'credits'
	},
	disputeWindowHours: {
		label: 'Dispute window',
		hint: 'How long a proposal can be disputed',
		min: 1,
		unit: 'hours'
	},
	startingReputation: {
		label: 'Starting reputation',
		hint: 'Reputation for new accounts',
		min: 0,
		unit: 'reputation'
	},
	minReputationToResolve: {
		label: 'Minimum reputation',
		hint: 'Needed to propose or dispute an outcome',
		min: 0,
		unit: 'reputation'
	},
	reputationGain: {
		label: 'Reputation gain',
		hint: 'For a correct proposal or dispute',
		min: 0,
		unit: 'reputation'
	},
	reputationLoss: {
		label: 'Reputation loss',
		hint: 'For a wrong proposal or dispute',
		min: 0,
		unit: 'reputation'
	},
	requireMarketApproval: {
		label: 'Require approval',
		hint: 'New markets stay hidden until an approver approves them'
	},
	backupIntervalHours: {
		label: 'Backup interval',
		hint: 'Time between automatic backups, 0 turns them off',
		min: 0,
		unit: 'hours'
	},
	backupKeep: {
		label: 'Backups to keep',
		hint: 'Of automatic backups and of those saved before an import. Manual backups are kept until deleted.',
		min: 1,
		unit: 'backups'
	}
};

export const settingGroups: { title: string; description: string; keys: SettingKey[] }[] = [
	{
		title: 'Credits',
		description: 'How many credits people get.',
		keys: ['startingBalance', 'dailyCredit']
	},
	{
		title: 'Resolution',
		description: 'How outcomes are proposed and disputed. Open proposals keep their current terms.',
		keys: ['resolutionBond', 'disputeWindowHours']
	},
	{
		title: 'Reputation',
		description: 'Who can resolve markets and how reputation changes.',
		keys: ['startingReputation', 'minReputationToResolve', 'reputationGain', 'reputationLoss']
	},
	{
		title: 'Markets',
		description: 'How new markets are published.',
		keys: ['requireMarketApproval']
	},
	{
		title: 'Backups',
		description: 'Saved in the backups folder next to the database.',
		keys: ['backupIntervalHours', 'backupKeep']
	}
];
