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
		hint: 'Money each new account starts with',
		min: 0,
		unit: 'credits'
	},
	dailyCredit: {
		label: 'Daily bonus',
		hint: 'Money everyone can claim once a day',
		min: 0,
		unit: 'credits'
	},
	resolutionBond: {
		label: 'Resolution bond',
		hint: 'Money held while proposing or disputing an outcome',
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
	allowSignUp: {
		label: 'Allow sign-ups',
		hint: 'New people can create an account'
	},
	requireMarketApproval: {
		label: 'Require approval',
		hint: 'New markets stay hidden until an approver approves them'
	},
	marketLiquidity: {
		label: 'Market liquidity',
		hint: 'How steady prices are in new markets',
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

export const settingGroups: { title: string; keys: SettingKey[] }[] = [
	{
		title: 'Accounts',
		keys: ['allowSignUp']
	},
	{
		title: 'Credits',
		keys: ['startingBalance', 'dailyCredit']
	},
	{
		title: 'Resolution',
		keys: ['resolutionBond', 'disputeWindowHours']
	},
	{
		title: 'Reputation',
		keys: ['startingReputation', 'minReputationToResolve', 'reputationGain', 'reputationLoss']
	},
	{
		title: 'Markets',
		keys: ['requireMarketApproval', 'marketLiquidity']
	},
	{
		title: 'Backups',
		keys: ['backupIntervalHours', 'backupKeep']
	}
];
