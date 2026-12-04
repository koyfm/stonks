import { DEFAULT_SETTINGS as settings } from '#lib/config.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { claimDaily, getProfile, UserError } from './accounts.ts';
import { addUser, testDb } from './test-db.ts';

const day = new Date('2026-01-01T12:00:00Z');
const nextDay = new Date('2026-01-02T00:00:00Z');

let db: ReturnType<typeof testDb>;
let admin: string, alice: string;

beforeEach(() => {
	db = testDb();
	admin = addUser(db, 'admin');
	alice = addUser(db, 'alice');
});

describe('accounts', () => {
	it('makes the first user admin and gives everyone starting credits', () => {
		expect(getProfile(db, admin).isAdmin).toBe(true);
		expect(getProfile(db, alice)).toMatchObject({
			isAdmin: false,
			isResolver: false,
			canApprove: false
		});
		expect(getProfile(db, alice).balance).toBe(settings.startingBalance);
	});

	it('allows one daily claim per UTC day', () => {
		claimDaily(db, alice, day);
		expect(() => claimDaily(db, alice, day)).toThrow(UserError);
		claimDaily(db, alice, nextDay);
		expect(getProfile(db, alice).balance).toBe(settings.startingBalance + 2 * settings.dailyCredit);
	});
});
