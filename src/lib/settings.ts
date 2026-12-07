import type { SettingKey, Settings } from './config.ts';

export type SettingUnit = 'credits' | 'hours' | 'reputation' | 'backups' | 'shares';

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
		hint: 'Credits each new account starts with',
		min: 0,
		unit: 'credits'
	},
	dailyCredit: {
		label: 'Daily credit',
		hint: 'Credits everyone can claim once a day',
		min: 0,
		unit: 'credits'
	},
	resolutionBond: {
		label: 'Resolution bond',
		hint: 'Credits held while proposing or disputing an outcome',
		min: 0,
		unit: 'credits'
	},
	disputeWindowHours: {
		label: 'Dispute window',
		hint: 'Time to dispute a proposed outcome',
		min: 1,
		unit: 'hours'
	},
	startingReputation: {
		label: 'Starting reputation',
		hint: 'Reputation each new account starts with',
		min: 0,
		unit: 'reputation'
	},
	minReputationToResolve: {
		label: 'Minimum reputation',
		hint: 'Reputation needed to propose or dispute an outcome',
		min: 0,
		unit: 'reputation'
	},
	reputationGain: {
		label: 'Reputation gain',
		hint: 'Reputation earned for a correct proposal or dispute',
		min: 0,
		unit: 'reputation'
	},
	reputationLoss: {
		label: 'Reputation loss',
		hint: 'Reputation lost for a wrong proposal or dispute',
		min: 0,
		unit: 'reputation'
	},
	requireMarketApproval: {
		label: 'Require approval',
		hint: 'New markets stay hidden until an approver approves them'
	},
	marketLiquidity: {
		label: 'Market liquidity',
		hint: 'How steady the odds of new markets are. Higher means each trade moves them less. A market can pay out at most about 69 × this many credits more than traders put in.',
		min: 1,
		unit: 'shares'
	},
	backupIntervalHours: {
		label: 'Backup interval',
		hint: 'Time between automatic backups, 0 to turn them off',
		min: 0,
		unit: 'hours'
	},
	backupKeep: {
		label: 'Backups to keep',
		hint: 'Automatic and pre-import backups to keep',
		min: 1,
		unit: 'backups'
	}
};

export const settingGroups: { title: string; description: string; keys: SettingKey[] }[] = [
	{
		title: 'Credits',
		description: 'Credits people receive.',
		keys: ['startingBalance', 'dailyCredit']
	},
	{
		title: 'Resolution',
		description: 'Terms for new proposals.',
		keys: ['resolutionBond', 'disputeWindowHours']
	},
	{
		title: 'Reputation',
		description: 'How reputation is earned and lost.',
		keys: ['startingReputation', 'minReputationToResolve', 'reputationGain', 'reputationLoss']
	},
	{
		title: 'Markets',
		description: 'How new markets are published and priced.',
		keys: ['requireMarketApproval', 'marketLiquidity']
	},
	{
		title: 'Backups',
		description: 'Automatic backups of all data.',
		keys: ['backupIntervalHours', 'backupKeep']
	}
];
