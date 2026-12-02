import { sql } from 'drizzle-orm';
import { createProfile } from './accounts.ts';
import { migrateDb, openDb } from './db/client.ts';
import * as schema from './db/schema.ts';

export function testDb() {
	const db = openDb(':memory:');
	migrateDb(db);
	return db;
}

export function addUser(db: ReturnType<typeof testDb>, id: string) {
	db.insert(schema.user)
		.values({ id, name: id, email: `${id}@example.com` })
		.run();
	createProfile(db, id);
	return id;
}

export function totalCredits(db: ReturnType<typeof testDb>) {
	const balances = db
		.select({ v: sql<number>`sum(${schema.profile.balance})` })
		.from(schema.profile)
		.get()!.v;
	const held = db
		.select({ v: sql<number>`coalesce(sum(${schema.order.remaining} * ${schema.order.price}), 0)` })
		.from(schema.order)
		.where(sql`${schema.order.status} = 'open' and ${schema.order.side} = 'buy'`)
		.get()!.v;
	const yes = db
		.select({ v: sql<number>`coalesce(sum(${schema.position.shares}), 0)` })
		.from(schema.position)
		.where(sql`${schema.position.outcome} = 'yes'`)
		.get()!.v;
	const m = db.select().from(schema.market).get();
	const collateral = m?.status === 'resolved' ? 0 : yes * 100;
	return balances + held + collateral;
}
