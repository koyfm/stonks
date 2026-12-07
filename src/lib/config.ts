export const SHARE_PAYOUT = 100;

export const DEFAULT_SETTINGS = {
	startingBalance: 1000,
	dailyCredit: 100,
	resolutionBond: 100,
	disputeWindowHours: 2,
	startingReputation: 10,
	minReputationToResolve: 5,
	reputationGain: 1,
	reputationLoss: 5,
	allowSignUp: true,
	requireMarketApproval: false,
	marketLiquidity: 25,
	backupIntervalHours: 24,
	backupKeep: 7
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;
