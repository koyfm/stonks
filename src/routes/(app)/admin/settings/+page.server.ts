import { db } from '#lib/server/db/index.ts';
import { attempt, formValues, parse, requireAdmin } from '#lib/server/forms.ts';
import { SettingsForm } from '#lib/server/schemas.ts';
import { updateSettings } from '#lib/server/settings.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const { user } = requireAdmin(event);
		const values = await formValues(event.request);
		return attempt('settings', () => updateSettings(db, user.id, parse(SettingsForm, values)));
	}
};
