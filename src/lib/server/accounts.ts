import { parseAccess } from '#lib/access.ts';
import { eq, sql } from 'drizzle-orm';
import { user } from './db/auth.schema.ts';
import { ledger, profile, type LedgerKind } from './db/market.schema.ts';
import type { Db } from './db/types.ts';
import { getSettings } from './settings.ts';

export class UserError extends Error {}

export function createProfile(db: Db, userId: string) {
	db.transaction(
		(tx) => {
			const settings = getSettings(tx);
			const isFirst = !tx.select({ userId: profile.userId }).from(profile).limit(1).get();
			if (isFirst) tx.update(user).set({ role: 'admin' }).where(eq(user.id, userId)).run();
			tx.insert(profile)
				.values({ userId, balance: 0, reputation: settings.startingReputation })
				.run();
			adjustBalance(tx, userId, settings.startingBalance, 'signup');
		},
		{ behavior: 'immediate' }
	);
}

export function getProfile(db: Db, userId: string) {
	const row = db
		.select({ profile, role: user.role })
		.from(profile)
		.innerJoin(user, eq(user.id, profile.userId))
		.where(eq(profile.userId, userId))
		.get();
	if (!row) throw new Error(`No profile for user ${userId}`);
	return { ...row.profile, ...parseAccess(row.role) };
}

export function ensureProfile(db: Db, userId: string) {
	if (!db.select().from(profile).where(eq(profile.userId, userId)).get()) createProfile(db, userId);
	return getProfile(db, userId);
}

export function adjustBalance(
	db: Db,
	userId: string,
	amount: number,
	kind: LedgerKind,
	marketId?: string
) {
	if (!Number.isInteger(amount)) throw new Error(`Non-integer credit amount ${amount}`);
	if (amount === 0) return;
	const updated = db
		.update(profile)
		.set({ balance: sql`${profile.balance} + ${amount}` })
		.where(sql`${profile.userId} = ${userId} and ${profile.balance} + ${amount} >= 0`)
		.run();
	if (updated.changes === 0) throw new UserError('Not enough credits');
	db.insert(ledger).values({ userId, amount, kind, marketId }).run();
}

export function adjustReputation(db: Db, userId: string, amount: number) {
	db.update(profile)
		.set({ reputation: sql`${profile.reputation} + ${amount}` })
		.where(eq(profile.userId, userId))
		.run();
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

export const canClaimDaily = (p: { lastClaimDay: string | null }, now: Date) =>
	p.lastClaimDay !== utcDay(now);

export function claimDaily(db: Db, userId: string, now: Date) {
	db.transaction(
		(tx) => {
			const claimed = tx
				.update(profile)
				.set({ lastClaimDay: utcDay(now) })
				.where(sql`${profile.userId} = ${userId} and ${profile.lastClaimDay} is not ${utcDay(now)}`)
				.run();
			if (claimed.changes === 0) throw new UserError('Already claimed today');
			adjustBalance(tx, userId, getSettings(tx).dailyCredit, 'daily');
		},
		{ behavior: 'immediate' }
	);
}
