import { isShareAmount } from '#lib/amm.ts';
import { DEFAULT_SETTINGS, type SettingKey, type Settings } from '#lib/config.ts';
import { settingFields } from '#lib/settings.ts';
import * as v from 'valibot';

const int = (name: string) =>
	v.pipe(
		v.string(),
		v.trim(),
		v.nonEmpty(`Enter ${name}`),
		v.toNumber(`${name} must be a number`),
		v.integer(`${name} must be a whole number`)
	);

const money = (name: string) =>
	v.pipe(
		v.string(),
		v.trim(),
		v.nonEmpty(`Enter ${name}`),
		v.toNumber(`${name} must be a number`),
		v.check((n) => Number.isFinite(n), `${name} must be a number`),
		v.transform((n) => n * 100),
		v.check((n) => Math.abs(n - Math.round(n)) < 1e-6, `Use at most 2 decimals for ${name}`),
		v.transform(Math.round)
	);

const shareCount = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty('Enter a number of shares'),
	v.toNumber('Shares must be a number'),
	v.check((n) => Number.isFinite(n) && n > 0, 'Enter a number of shares'),
	v.check(isShareAmount, 'Use at most 2 decimals for shares')
);

const outcome = v.picklist(['yes', 'no'], 'Choose Yes or No');

export const TradeForm = v.intersect([
	v.object({ outcome }),
	v.variant(
		'side',
		[
			v.object({ side: v.literal('buy'), amount: money('an amount') }),
			v.object({ side: v.literal('sell'), shares: shareCount })
		],
		'Choose buy or sell'
	)
]);

export const OutcomeForm = v.object({ outcome });

export const MarketForm = v.object({
	question: v.pipe(v.string(), v.trim()),
	rules: v.pipe(v.string(), v.trim()),
	closesAt: v.pipe(
		v.string(),
		v.nonEmpty('Choose a closing time'),
		v.toDate('Invalid closing time')
	)
});

const email = v.pipe(v.string(), v.trim(), v.email('Enter a valid email'));
const password = v.pipe(v.string(), v.minLength(8, 'Password must be at least 8 characters'));

export const SignInForm = v.object({ email, password });

export const SignUpForm = v.object({
	name: v.pipe(
		v.string(),
		v.trim(),
		v.nonEmpty('Enter your name'),
		v.maxLength(50, 'Name is too long')
	),
	email,
	password
});

export const SwitchUserForm = v.object({ email, redirectTo: v.optional(v.string()) });

const checkbox = v.optional(
	v.pipe(
		v.string(),
		v.transform((value) => value === 'on')
	),
	''
);

export const AccessForm = v.object({
	isAdmin: checkbox,
	isResolver: checkbox,
	canApprove: checkbox
});

export const CreditsForm = v.object({
	amount: v.pipe(
		money('an amount'),
		v.check((n) => n !== 0, 'Enter an amount other than 0')
	)
});

export const ReputationForm = v.object({ reputation: int('a reputation') });

export const RejectForm = v.object({
	reason: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200, 'Keep the reason short')), '')
});

export const BanForm = v.object({
	reason: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200, 'Keep the reason short')), '')
});

function settingSchema(key: SettingKey): v.GenericSchema<string | undefined, number | boolean> {
	const field = settingFields[key];
	if (!('min' in field)) return checkbox;
	const { label, min, unit } = field;
	return v.pipe(
		unit === 'credits' ? money(label) : int(label),
		v.minValue(min, `${label} must be at least ${min}`)
	);
}

export const SettingsForm = v.object(
	Object.fromEntries(
		(Object.keys(DEFAULT_SETTINGS) as SettingKey[]).map((key) => [key, settingSchema(key)])
	) as { [K in SettingKey]: v.GenericSchema<string | undefined, Settings[K]> }
);
