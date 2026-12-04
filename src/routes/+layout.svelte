<script lang="ts">
	import { Plus, Search } from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import AccountMenu from '#lib/components/AccountMenu.svelte';
	import Gem from '#lib/components/Gem.svelte';
	import DevUserSwitcher from '#lib/components/DevUserSwitcher.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import Toaster from '#lib/components/Toaster.svelte';
	import { credits } from '#lib/format.ts';
	import type { LayoutProps } from './$types';
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';
	import '../app.css';

	let { children, data }: LayoutProps = $props();

	onMount(() => {
		document.body.dataset.hydrated = '';
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Stonks</title>
</svelte:head>

<ModeWatcher />
<Toaster />

<header class="sticky top-0 z-20 border-b border-line bg-page/85 backdrop-blur">
	<div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-6">
		<a
			href={resolve('/')}
			class="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight"
		>
			<img src={favicon} alt="" class="size-8" />
			<span class="hidden sm:inline">Stonks</span>
		</a>

		<form action={resolve('/')} class="relative max-w-md min-w-0 flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint"
			/>
			<input
				name="q"
				type="search"
				placeholder="Search markets"
				aria-label="Search markets"
				value={page.url.pathname === '/' ? (page.url.searchParams.get('q') ?? '') : ''}
				class="w-full rounded-lg border border-transparent bg-subtle py-2 pr-3 pl-9 text-sm placeholder:text-faint focus:border-accent focus:bg-surface focus:ring-0"
			/>
		</form>

		<nav class="ml-auto flex items-center gap-1 sm:gap-2">
			{#if data.devUsers.length}
				<DevUserSwitcher users={data.devUsers} current={data.account?.name ?? null} />
			{/if}
			{#if data.account}
				{#if data.account.access.canApprove && (data.settings.requireMarketApproval || data.account.pendingMarkets)}
					<a href={resolve('/(app)/approvals')} class="btn-ghost hidden md:inline-flex">
						Approvals
						{#if data.account.pendingMarkets}
							<span class="rounded-full bg-accent px-1.5 text-xs font-semibold text-white">
								{data.account.pendingMarkets}
							</span>
						{/if}
					</a>
				{/if}
				{#if data.account.access.isResolver}
					<a href={resolve('/(app)/disputes')} class="btn-ghost hidden md:inline-flex">Disputes</a>
				{/if}
				{#if data.account.access.isAdmin}
					<a href={resolve('/(app)/admin')} class="btn-ghost hidden md:inline-flex">Admin</a>
				{/if}
				<a
					href={resolve('/(app)/profile')}
					class="hidden rounded-lg px-3 py-1 text-center leading-tight hover:bg-subtle lg:block"
				>
					<span class="block text-xs text-muted">Portfolio</span>
					<span class="text-sm font-semibold text-yes">
						<Gem class="size-4" />
						{credits(data.account.portfolio)}
					</span>
				</a>
				<a
					href={resolve('/(app)/profile')}
					class="hidden rounded-lg px-3 py-1 text-center leading-tight hover:bg-subtle sm:block"
				>
					<span class="block text-xs text-muted">Credits</span>
					<span class="text-sm font-semibold text-yes">
						<Gem class="size-4" />
						{credits(data.account.balance)}
					</span>
				</a>
				{#if data.account.canClaim}
					<form method="post" action="/claim" use:enhance>
						<button class="btn-primary">
							<Plus class="size-4" /> Claim daily
						</button>
					</form>
				{/if}
				<ThemeToggle />
				<AccountMenu
					name={data.account.name}
					reputation={data.account.reputation}
					access={data.account.access}
					showApprovals={data.settings.requireMarketApproval || data.account.pendingMarkets > 0}
				/>
			{:else}
				<ThemeToggle />
				<a href={resolve('/(auth)/login')} class="btn-ghost">Log in</a>
				<a href={resolve('/(auth)/login?mode=signUp')} class="btn-primary">Sign up</a>
			{/if}
		</nav>
	</div>
</header>

<main class="mx-auto max-w-7xl px-4 py-6 sm:py-8">
	{@render children()}
</main>

<footer class="mx-auto max-w-7xl px-4 pb-6 text-xs text-faint">
	<a href="https://github.com/koyfm/stonks/releases" class="hover:text-muted">
		Stonks v{__VERSION__}
	</a>
</footer>
