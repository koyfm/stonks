import { parseAccess, type Access } from '#lib/access.ts';
import { desc, eq, like, or, sql } from 'drizzle-orm';
import { adjustBalance, getProfile, UserError } from '../accounts.ts';
import { user } from '../db/auth.schema.ts';
import { ledger, market, order, profile, resolution } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';
import { releaseUserOrders } from '../markets/trading.ts';
import { record } from './audit.ts';

export function requireAdmin(db: Db, userId: string) {
	if (!getProfile(db, userId).isAdmin) throw new UserError('Only admins can do this');
}

export function requireOtherUser(actorId: string, userId: string) {
	if (actorId === userId) throw new UserError('You can’t do this to your own account');
}

const columns = {
	id: user.id,
	name: user.name,
	email: user.email,
	role: user.role,
	banned: sql<boolean>`coalesce(${user.banned}, 0) = 1`,
	banReason: user.banReason,
	createdAt: user.createdAt,
	balance: profile.balance,
	reputation: profile.reputation
};

const withAccess = <T extends { role: string | null }>({ role, ...row }: T) => ({
	...row,
	...parseAccess(role)
});

export function listUsers(db: Db, query = '', access?: keyof Access) {
	const q = `%${query.trim()}%`;
	return db
		.select(columns)
		.from(user)
		.innerJoin(profile, eq(profile.userId, user.id))
		.where(query.trim() ? or(like(user.name, q), like(user.email, q)) : undefined)
		.orderBy(user.name)
		.all()
		.map(withAccess)
		.filter((u) => !access || u[access]);
}

export function getUser(db: Db, userId: string) {
	const row = db
		.select(columns)
		.from(user)
		.innerJoin(profile, eq(profile.userId, user.id))
		.where(eq(user.id, userId))
		.get();
	return row && withAccess(row);
}

export const recentLedger = (db: Db, userId: string) =>
	db
		.select()
		.from(ledger)
		.where(eq(ledger.userId, userId))
		.orderBy(desc(ledger.id))
		.limit(20)
		.all();

export function deletionBlocker(db: Db, userId: string) {
	const checks = [
		{
			reason: 'they have traded',
			found: () => db.select({ id: order.id }).from(order).where(eq(order.userId, userId)).get()
		},
		{
			reason: 'they have created markets',
			found: () =>
				db.select({ id: market.id }).from(market).where(eq(market.creatorId, userId)).get()
		},
		{
			reason: 'they have proposed or disputed outcomes',
			found: () =>
				db
					.select({ id: resolution.marketId })
					.from(resolution)
					.where(or(eq(resolution.proposerId, userId), eq(resolution.disputerId, userId)))
					.get()
		}
	];
	return checks.find((c) => c.found())?.reason ?? null;
}

export function assertDeletable(db: Db, userId: string) {
	const blocker = deletionBlocker(db, userId);
	if (blocker) throw new UserError(`This account can’t be deleted because ${blocker}.`);
}

export function adjustCredits(db: Db, input: { actorId: string; userId: string; amount: number }) {
	db.transaction(
		(tx) => {
			requireAdmin(tx, input.actorId);
			adjustBalance(tx, input.userId, input.amount, 'admin_adjust');
			record(tx, {
				actorId: input.actorId,
				targetId: input.userId,
				action: 'credits',
				details: { label: 'Credits', amount: input.amount, unit: 'credits' }
			});
		},
		{ behavior: 'immediate' }
	);
}

export function setReputation(
	db: Db,
	input: { actorId: string; userId: string; reputation: number }
) {
	db.transaction(
		(tx) => {
			requireAdmin(tx, input.actorId);
			const before = getProfile(tx, input.userId).reputation;
			if (before === input.reputation) return;
			tx.update(profile)
				.set({ reputation: input.reputation })
				.where(eq(profile.userId, input.userId))
				.run();
			record(tx, {
				actorId: input.actorId,
				targetId: input.userId,
				action: 'reputation',
				details: { label: 'Reputation', from: before, to: input.reputation, unit: 'reputation' }
			});
		},
		{ behavior: 'immediate' }
	);
}

export function afterBan(db: Db, input: { actorId: string; userId: string; reason: string }) {
	db.transaction(
		(tx) => {
			releaseUserOrders(tx, input.userId);
			record(tx, {
				actorId: input.actorId,
				targetId: input.userId,
				action: 'ban',
				details: { label: 'Banned', note: input.reason || undefined }
			});
		},
		{ behavior: 'immediate' }
	);
}
