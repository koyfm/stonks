import { migrateDb, openDb } from '#lib/server/db/client.ts';
import { SEED_PASSWORD, listSeedUsers, seed } from '#lib/server/seed.ts';

const path = process.env.DATABASE_URL;
if (!path) throw new Error('DATABASE_URL is not set');

const db = openDb(path);
migrateDb(db);

if (await seed(db)) {
	console.log(`Seeded ${path}. Log in with any of these, password "${SEED_PASSWORD}":`);
	for (const u of listSeedUsers(db)) console.log(`  ${u.email}`);
} else {
	console.log(`${path} is already seeded. Delete it and run this again to start over.`);
}
