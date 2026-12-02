import { migrateDb } from './client.ts';
import { db } from './index.ts';

export const runMigrations = () => migrateDb(db);
