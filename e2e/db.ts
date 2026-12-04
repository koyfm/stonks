import Database from 'better-sqlite3';

let client: Database.Database | undefined;

function db() {
	const path = process.env.E2E_DATABASE_URL;
	if (!path) throw new Error('E2E_DATABASE_URL is not set');
	client ??= new Database(path);
	client.pragma('busy_timeout = 5000');
	return client;
}

const hoursAgo = (hours: number) => Date.now() - hours * 3_600_000;

export const setRole = (userId: string, role: string) =>
	db().prepare('update user set role = ? where id = ?').run(role, userId);

export const closeMarket = (marketId: string) =>
	db().prepare('update market set closes_at = ? where id = ?').run(hoursAgo(1), marketId);

export const expireProposal = (marketId: string) =>
	db()
		.prepare('update resolution set created_at = ? where market_id = ?')
		.run(hoursAgo(24), marketId);

export const balance = (userId: string) =>
	(db().prepare('select balance from profile where user_id = ?').get(userId) as { balance: number })
		.balance;

export const accountsFor = (email: string) =>
	db()
		.prepare(
			'select user.id as userId, account.provider_id as providerId from user join account on account.user_id = user.id where user.email = ? order by account.provider_id'
		)
		.all(email) as { userId: string; providerId: string }[];

export const markPending = (marketId: string) =>
	db().prepare("update market set status = 'pending' where id = ?").run(marketId);
