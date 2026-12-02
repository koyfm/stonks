import * as v from 'valibot';

const int = (name: string) =>
	v.pipe(
		v.string(),
		v.trim(),
		v.nonEmpty(`Enter ${name}`),
		v.toNumber(`${name} must be a number`),
		v.integer(`${name} must be a whole number`)
	);

const outcome = v.picklist(['yes', 'no'], 'Choose Yes or No');

export const OrderForm = v.intersect([
	v.object({ outcome, side: v.picklist(['buy', 'sell'], 'Choose buy or sell') }),
	v.variant('type', [
		v.object({
			type: v.literal('limit'),
			price: int('a price'),
			shares: int('a number of shares')
		}),
		v.object({ type: v.literal('market'), amount: int('an amount') })
	])
]);

export const CancelForm = v.object({ orderId: int('an order') });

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
