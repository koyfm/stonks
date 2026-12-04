import { accessLabels, accessRoles, parseAccess } from '#lib/access.ts';
import { listAudit, record } from '#lib/server/admin/audit.ts';
import {
	adjustCredits,
	afterBan,
	assertDeletable,
	deletionBlocker,
	getUser,
	recentLedger,
	requireOtherUser,
	setReputation
} from '#lib/server/admin/users.ts';
import { auth } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { attempt, attemptAsync, formValues, parse, requireAdmin } from '#lib/server/forms.ts';
import { AccessForm, BanForm, CreditsForm, ReputationForm } from '#lib/server/schemas.ts';
import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const target = getUser(db, params.id);
	if (!target) error(404, 'User not found');
	return {
		target,
		isSelf: target.id === locals.user?.id,
		deletionBlocker: deletionBlocker(db, target.id),
		ledger: recentLedger(db, target.id),
		audit: listAudit(db, target.id, 20)
	};
};

function context(event: RequestEvent<{ id: string }>) {
	const { user } = requireAdmin(event);
	const target = getUser(db, event.params.id);
	if (!target) error(404, 'User not found');
	return { actorId: user.id, target, headers: event.request.headers };
}

export const actions: Actions = {
	access: async (event) => {
		const { actorId, target, headers } = context(event);
		const values = await formValues(event.request);
		return attemptAsync('access', async () => {
			const roles = accessRoles(parse(AccessForm, values));
			requireOtherUser(actorId, target.id);
			const describe = (labels: string[]) => labels.join(', ') || 'None';
			const from = describe(accessLabels(target));
			const to = describe(accessLabels(parseAccess(roles.join(','))));
			if (from === to) return;
			await auth.api.setRole({ body: { userId: target.id, role: roles }, headers });
			record(db, {
				actorId,
				targetId: target.id,
				action: 'role',
				details: { label: 'Access', from, to }
			});
		});
	},
	credits: async (event) => {
		const { actorId, target } = context(event);
		const values = await formValues(event.request);
		return attempt('credits', () =>
			adjustCredits(db, { actorId, userId: target.id, ...parse(CreditsForm, values) })
		);
	},
	reputation: async (event) => {
		const { actorId, target } = context(event);
		const values = await formValues(event.request);
		return attempt('reputation', () =>
			setReputation(db, { actorId, userId: target.id, ...parse(ReputationForm, values) })
		);
	},
	ban: async (event) => {
		const { actorId, target, headers } = context(event);
		const values = await formValues(event.request);
		return attemptAsync('ban', async () => {
			const { reason } = parse(BanForm, values);
			requireOtherUser(actorId, target.id);
			await auth.api.banUser({
				body: { userId: target.id, banReason: reason || undefined },
				headers
			});
			afterBan(db, { actorId, userId: target.id, reason });
		});
	},
	unban: (event) => {
		const { actorId, target, headers } = context(event);
		return attemptAsync('ban', async () => {
			await auth.api.unbanUser({ body: { userId: target.id }, headers });
			record(db, { actorId, targetId: target.id, action: 'unban', details: { label: 'Unbanned' } });
		});
	},
	delete: async (event) => {
		const { actorId, target, headers } = context(event);
		const result = await attemptAsync('delete', async () => {
			requireOtherUser(actorId, target.id);
			assertDeletable(db, target.id);
			await auth.api.removeUser({ body: { userId: target.id }, headers });
			record(db, {
				actorId,
				action: 'delete_user',
				details: { label: 'Deleted account', note: `${target.name} (${target.email})` }
			});
		});
		if ('status' in result) return result;
		redirect(303, '/admin');
	}
};
