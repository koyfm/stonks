import { DATABASE_URL } from '$app/env/private';
import { BackupStore } from './store.ts';

export const backupStore = BackupStore.besideDatabase(DATABASE_URL);
