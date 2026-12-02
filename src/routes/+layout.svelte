<script lang="ts">
	import { resolve } from '$app/paths';
	import favicon from '#lib/assets/favicon.svg';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { LayoutProps } from './$types';
	import { ModeWatcher } from 'mode-watcher';
	import '../app.css';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Stonks</title>
</svelte:head>

<ModeWatcher />

<header class="sticky top-0 z-20 border-b border-line bg-page/85 backdrop-blur">
	<div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-6">
		<a
			href={resolve('/')}
			class="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight"
		>
			<img src={favicon} alt="" class="size-8" />
			<span class="hidden sm:inline">Stonks</span>
		</a>

		<nav class="ml-auto flex items-center gap-1 sm:gap-2">
			<ThemeToggle />
		</nav>
	</div>
</header>

<main class="mx-auto max-w-7xl px-4 py-6 sm:py-8">
	{@render children()}
</main>
