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
	return db
		.select({ v: sql<number>`sum(${schema.profile.balance})` })
		.from(schema.profile)
		.get()!.v;
}
