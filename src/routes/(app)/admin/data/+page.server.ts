import { UserError } from '#lib/server/accounts.ts';
import { record } from '#lib/server/admin/audit.ts';
import { migrationTags } from '#lib/server/backup/format.ts';
import { backupStore } from '#lib/server/backup/server.ts';
import { lastScheduledBackupError } from '#lib/server/backup/store.ts';
import { db } from '#lib/server/db/index.ts';
import { formValues, requireAdmin } from '#lib/server/forms.ts';
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	backups: backupStore.list(),
	schemas: migrationTags(),
	writeError: backupStore.writeError(),
	scheduledBackupError: lastScheduledBackupError()
});

async function replaceData(event: RequestEvent, read: () => Promise<Uint8Array>) {
	const { user } = requireAdmin(event);
	try {
		const bytes = await read();
		backupStore.restore(db, bytes, { appVersion: __VERSION__, actorId: user.id });
	} catch (error) {
		if (error instanceof UserError) return fail(400, { message: error.message });
		throw error;
	}
	redirect(303, '/login');
}

export const actions: Actions = {
	backup: (event) => {
		requireAdmin(event);
		try {
			backupStore.create(db, 'manual', __VERSION__);
		} catch (error) {
			if (error instanceof UserError) return fail(500, { message: error.message });
			throw error;
		}
		return { saved: true };
	},
	delete: async (event) => {
		const { user } = requireAdmin(event);
		const { name } = await formValues(event.request);
		try {
			if (!name || !backupStore.delete(name))
				return fail(404, { message: 'That backup no longer exists' });
		} catch (error) {
			if (error instanceof UserError) return fail(500, { message: error.message });
			throw error;
		}
		record(db, {
			actorId: user.id,
			action: 'delete_backup',
			details: { label: 'Deleted backup', note: name }
		});
		return { deleted: true };
	},
	import: (event) =>
		replaceData(event, async () => {
			const file = (await event.request.formData()).get('file');
			if (!(file instanceof File) || file.size === 0) throw new UserError('Choose a backup file');
			return new Uint8Array(await file.arrayBuffer());
		}),
	restore: (event) =>
		replaceData(event, async () => {
			const { name } = await formValues(event.request);
			const bytes = name && backupStore.read(name);
			if (!bytes) throw new UserError('That backup no longer exists');
			return bytes;
		})
};
