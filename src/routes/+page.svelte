<script lang="ts">
	import { Plus, TrendingUp } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import MarketCard from '#lib/components/MarketCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const emptyMessage = $derived.by(() => {
		if (data.query) return 'No markets match your search';
		if (data.tab === 'resolved') return 'No resolved markets yet';
		return 'No markets yet';
	});

	const tabHref = (tab: 'active' | 'resolved', q = data.query) => {
		const params = { ...(tab === 'resolved' && { tab }), ...(q && { q }) };
		return resolve(`/?${new URLSearchParams(params).toString()}`);
	};
</script>

<div class="mb-6 flex items-end gap-6 border-b border-line">
	<a href={tabHref('active')} class={['tab', data.tab === 'active' && 'tab-active']}>Trending</a>
	<a href={tabHref('resolved')} class={['tab', data.tab === 'resolved' && 'tab-active']}>
		Resolved
	</a>
	{#if data.account}
		<a href={resolve('/(app)/create')} class="mb-2 ml-auto btn-secondary">
			<Plus class="size-4" /> New market
		</a>
	{/if}
</div>

{#if data.query}
	<p class="mb-4 text-sm text-muted">
		{data.markets.length}
		{data.markets.length === 1 ? 'result' : 'results'} for
		<span class="font-semibold text-fg">“{data.query}”</span>
		·
		<a href={tabHref(data.tab, '')} class="font-medium text-accent hover:underline">Clear</a>
	</p>
{/if}

{#if data.markets.length === 0}
	<div class="flex flex-col items-center card px-6 py-20 text-center">
		<div class="rounded-full bg-accent/10 p-4 text-accent">
			<TrendingUp class="size-8" />
		</div>
		<p class="mt-4 text-lg font-semibold">
			{emptyMessage}
		</p>
		<p class="mt-1 text-sm text-muted">
			Ask your friends a yes/no question and let them put their credits where their mouth is.
		</p>
		<a href={resolve('/(app)/create')} class="mt-6 btn-primary">Create a market</a>
	</div>
{:else}
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
		{#each data.markets as market (market.id)}
			<MarketCard {market} now={data.now} />
		{/each}
	</div>
{/if}
