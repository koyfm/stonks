<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { DAILY_CREDIT, STARTING_BALANCE } from '#lib/config.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	const redirectTo = $derived.by(() => {
		const to = page.url.searchParams.get('redirectTo');
		return to ? `&redirectTo=${encodeURIComponent(to)}` : '';
	});

	// svelte-ignore state_referenced_locally
	let mode = $state<'signIn' | 'signUp'>(
		form?.mode ?? (page.url.searchParams.get('mode') === 'signUp' ? 'signUp' : 'signIn')
	);
</script>

<div class="mx-auto mt-12 max-w-sm">
	<div class="card p-6">
		<h1 class="text-center text-2xl font-bold">
			{mode === 'signIn' ? 'Welcome back' : 'Join Stonks'}
		</h1>
		{#if mode === 'signUp'}
			<p class="mt-2 text-center text-sm text-muted">
				Start with {STARTING_BALANCE} credits and claim {DAILY_CREDIT} more every day.
			</p>
		{/if}

		<form method="post" action="?/{mode}{redirectTo}" use:enhance class="mt-6 space-y-3">
			{#if mode === 'signUp'}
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
				autocomplete={mode === 'signIn' ? 'current-password' : 'new-password'}
				class="input"
			/>
			<button class="btn-primary w-full py-2.5">{mode === 'signIn' ? 'Log in' : 'Sign up'}</button>
		</form>

		{#if form?.message}
			<p class="mt-3 notice-error text-center">{form.message}</p>
		{/if}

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
	</div>
</div>
