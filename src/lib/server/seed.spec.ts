import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { user } from './db/auth.schema.ts';
import { market, profile } from './db/market.schema.ts';
import { listSeedUsers, seed } from './seed.ts';
import { testDb } from './test-db.ts';

describe('seed', () => {
	it('creates demo users and markets in every state, once', async () => {
		const db = testDb();
		expect(await seed(db)).toBe(true);
		expect(await seed(db)).toBe(false);

		expect(listSeedUsers(db).map((u) => u.name)).toEqual(['Alice', 'Bob', 'Carol', 'Dan']);
		const statuses = db
			.select({ status: market.status })
			.from(market)
			.all()
			.map((m) => m.status);
		expect(new Set(statuses)).toEqual(new Set(['open', 'proposed', 'disputed', 'resolved']));
		const roles = db.select({ role: user.role }).from(user).all();
		expect(roles.map((r) => r.role).sort()).toEqual(['admin', 'resolver,approver', 'user', 'user']);
		const negative = db
			.select({ n: sql<number>`count(*)` })
			.from(profile)
			.where(sql`${profile.balance} < 0`)
			.get();
		expect(negative?.n).toBe(0);
	});

	it('adds the markets again for existing demo users when there are none', async () => {
		const db = testDb();
		await seed(db);
		const before = db.select().from(market).all().length;
		db.delete(market).run();

		expect(await seed(db)).toBe(true);
		expect(db.select().from(market).all()).toHaveLength(before);
		expect(listSeedUsers(db)).toHaveLength(4);
	});
});
