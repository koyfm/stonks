<script lang="ts">
	import MarketAvatar from '#lib/components/MarketAvatar.svelte';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { date, percent, volume } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const m = $derived(data.market);
	const tradable = $derived(m.status === 'open' && data.now < m.closesAt);
</script>

<svelte:head>
	<title>{m.question} · Stonks</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<header class="flex items-start gap-4">
		<MarketAvatar market={m} size="lg" />
		<div class="min-w-0">
			<h1 class="text-2xl leading-tight font-bold sm:text-[1.65rem]">{m.question}</h1>
			<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
				<StatusBadge status={m.status} closed={!tradable} />
				<span>{volume(m.volume)} Vol.</span>
				<span>{tradable ? 'Ends' : 'Ended'} {date(m.closesAt)}</span>
				<span>Created by <span class="text-fg">{data.creatorName}</span></span>
			</div>
		</div>
	</header>

	{#if m.status === 'resolved'}
		<div class="text-3xl font-bold">Resolved <OutcomeTag outcome={m.outcome!} /></div>
	{:else}
		<div class="flex items-baseline gap-2">
			<span class="text-4xl font-bold text-accent">{percent(data.chance)}</span>
			<span class="text-lg font-semibold text-accent">chance</span>
		</div>
	{/if}

	<section class="card p-4">
		<h2 class="card-title">Rules</h2>
		<p class="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{m.rules}</p>
	</section>
</div>
