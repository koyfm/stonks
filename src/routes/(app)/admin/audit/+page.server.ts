import { listAudit } from '#lib/server/admin/audit.ts';
import { db } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ audit: listAudit(db) });
