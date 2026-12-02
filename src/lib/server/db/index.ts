import { DATABASE_URL } from '$app/env/private';
import { openDb } from './client.ts';

export const db = openDb(DATABASE_URL);
