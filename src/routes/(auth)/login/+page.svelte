<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { money } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const redirectTo = $derived.by(() => {
		const to = page.url.searchParams.get('redirectTo');
		return to ? `&redirectTo=${encodeURIComponent(to)}` : '';
	});

	const ssoError = $derived.by(() => {
		const error = page.url.searchParams.get('error');
		if (!error) return null;
		return 'Single sign-on failed, please try again';
	});

	type Mode = 'signIn' | 'signUp';

	function initialMode(): Mode {
		if (form?.mode) return form.mode;
		if (page.url.searchParams.get('mode') === 'signUp') return 'signUp';
		return 'signIn';
	}

	let mode = $state(initialMode());
	const signingUp = $derived(mode === 'signUp' && data.canSignUp);
</script>

<div class="mx-auto mt-12 max-w-sm">
	<div class="card p-6">
		<h1 class="text-center text-2xl font-bold">
			{signingUp ? 'Join Stonks' : 'Welcome back'}
		</h1>
		{#if signingUp}
			<p class="mt-2 text-center text-sm text-muted">
				Start with {money(data.settings.startingBalance)}{#if data.settings.dailyCredit > 0}
					and claim {money(data.settings.dailyCredit)} more every day{/if}.
			</p>
		{/if}

		{#if data.ssoName}
			<form method="post" action="?/sso{redirectTo}" class="mt-6">
				<button class="btn-primary w-full py-2.5">Continue with {data.ssoName}</button>
			</form>
			{#if data.passwordLogin}
				<p class="mt-4 text-center text-xs text-muted uppercase">or</p>
			{/if}
		{/if}

		{#if data.passwordLogin}
			<form
				method="post"
				action="?/{signingUp ? 'signUp' : 'signIn'}{redirectTo}"
				use:enhance
				class="mt-6 space-y-3"
			>
				{#if signingUp}
					<input name="name" required placeholder="Name" autocomplete="nickname" class="input" />
				{/if}
				<input
					name="email"
					type="email"
					required
					placeholder="Email"
					autocomplete="email"
					class="input"
				/>
				<input
					name="password"
					type="password"
					required
					minlength="8"
					placeholder="Password"
					autocomplete={signingUp ? 'new-password' : 'current-password'}
					class="input"
				/>
				<button class="btn-primary w-full py-2.5">
					{signingUp ? 'Sign up' : 'Log in'}
				</button>
			</form>
		{/if}

		{#if form?.message || ssoError}
			<p class="mt-3 notice-error text-center">{form?.message ?? ssoError}</p>
		{/if}

		{#if data.canSignUp}
			<p class="mt-6 text-center text-sm text-muted">
				{mode === 'signIn' ? 'New here?' : 'Already have an account?'}
				<button
					type="button"
					class="font-semibold text-accent"
					onclick={() => (mode = mode === 'signIn' ? 'signUp' : 'signIn')}
				>
					{mode === 'signIn' ? 'Sign up' : 'Log in'}
				</button>
			</p>
		{/if}
	</div>
</div>
