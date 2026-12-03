import type { AuditDetails } from '#lib/audit.ts';
import { desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { user } from '../db/auth.schema.ts';
import { audit, type AuditAction } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';

export function record(
	db: Db,
	entry: { actorId: string | null; action: AuditAction; details: AuditDetails; targetId?: string }
) {
	db.insert(audit).values(entry).run();
}

const actor = alias(user, 'actor');
const target = alias(user, 'target');

export const listAudit = (db: Db, targetId?: string, limit = 200) =>
	db
		.select({
			id: audit.id,
			action: audit.action,
			details: audit.details,
			createdAt: audit.createdAt,
			actor: { id: actor.id, name: actor.name },
			target: { id: target.id, name: target.name }
		})
		.from(audit)
		.leftJoin(actor, eq(audit.actorId, actor.id))
		.leftJoin(target, eq(audit.targetId, target.id))
		.where(targetId ? eq(audit.targetId, targetId) : undefined)
		.orderBy(desc(audit.id))
		.limit(limit)
		.all();
