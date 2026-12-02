import * as v from 'valibot';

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
