import { DEFAULT_SETTINGS } from '#lib/config.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { claimDaily, getProfile } from './accounts.ts';
import { listAudit } from './admin/audit.ts';
import { market, setting } from './db/market.schema.ts';
import { cancelMarket } from './markets/admin.ts';
import { disputeResolution, proposeResolution } from './markets/resolution.ts';
import { getSettings, updateSettings } from './settings.ts';
import { addUser, testDb, totalCredits } from './test-db.ts';

let db: ReturnType<typeof testDb>;
let admin: string, alice: string, bob: string;

beforeEach(() => {
	db = testDb();
	admin = addUser(db, 'admin');
	alice = addUser(db, 'alice');
	bob = addUser(db, 'bob');
});

describe('settings', () => {
	it('falls back to defaults and only stores overrides', () => {
		expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
		updateSettings(db, admin, { ...DEFAULT_SETTINGS, dailyCredit: 150 });
		expect(getSettings(db).dailyCredit).toBe(150);
		expect(db.select().from(setting).all()).toEqual([{ key: 'dailyCredit', value: 150 }]);
		expect(listAudit(db).map((a) => a.details)).toEqual([
			{ label: 'Daily credit', from: DEFAULT_SETTINGS.dailyCredit, to: 150, unit: 'credits' }
		]);

		updateSettings(db, admin, DEFAULT_SETTINGS);
		expect(db.select().from(setting).all()).toEqual([]);
	});

	it('applies to new accounts and daily claims', () => {
		updateSettings(db, admin, { ...DEFAULT_SETTINGS, startingBalance: 50, dailyCredit: 7 });
		const carol = addUser(db, 'carol');
		claimDaily(db, carol, new Date());
		expect(getProfile(db, carol).balance).toBe(57);
	});

	it('keeps the bond of proposals that are already open', () => {
		const t0 = new Date('2026-01-01T12:00:00Z');
		const afterClose = new Date('2026-01-02T01:00:00Z');
		db.insert(market)
			.values({
				id: 'm',
				question: 'Will it?',
				rules: 'Yes if it does.',
				creatorId: admin,
				closesAt: new Date('2026-01-02T00:00:00Z'),
				createdAt: t0
			})
			.run();
		proposeResolution(db, { marketId: 'm', userId: alice, outcome: 'yes' }, afterClose);
		updateSettings(db, admin, { ...DEFAULT_SETTINGS, resolutionBond: 300 });
		disputeResolution(db, { marketId: 'm', userId: bob }, afterClose);

		const bond = DEFAULT_SETTINGS.resolutionBond;
		expect(getProfile(db, bob).balance).toBe(DEFAULT_SETTINGS.startingBalance - bond);
		cancelMarket(db, { marketId: 'm', userId: admin }, afterClose);
		expect(totalCredits(db)).toBe(3 * DEFAULT_SETTINGS.startingBalance);
	});
});
