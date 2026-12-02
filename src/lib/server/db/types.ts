import type { RunResult } from 'better-sqlite3';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema.ts';

export type Db = BaseSQLiteDatabase<'sync', RunResult, typeof schema>;
