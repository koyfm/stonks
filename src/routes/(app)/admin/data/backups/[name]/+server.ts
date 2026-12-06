import { record } from '#lib/server/admin/audit.ts';
import { backupStore } from '#lib/server/backup/server.ts';
import { db } from '#lib/server/db/index.ts';
import { requireAdmin } from '#lib/server/forms.ts';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	const { user } = requireAdmin(event);
	const bytes = backupStore.read(event.params.name);
	if (!bytes) error(404, 'Backup not found');
	record(db, {
		actorId: user.id,
		action: 'export',
		details: { label: 'Downloaded backup', note: event.params.name }
	});
	return new Response(new Uint8Array(bytes), {
		headers: {
			'content-type': 'application/gzip',
			'content-disposition': `attachment; filename="${event.params.name}"`
		}
	});
};
