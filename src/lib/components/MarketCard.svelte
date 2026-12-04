<script lang="ts">
	import { resolve } from '$app/paths';
	import { date, volume } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { PricePoint } from '#lib/history.ts';
	import type { MarketStatus, Outcome } from '#lib/server/db/market.schema.ts';
	import Gauge from './Gauge.svelte';
	import MarketAvatar from './MarketAvatar.svelte';
	import Sparkline from './Sparkline.svelte';
	import StatusBadge from './StatusBadge.svelte';

	let {
		market,
		now
	}: {
		market: {
			id: string;
			question: string;
			chance: number;
			volume: number;
			closesAt: Date;
			status: MarketStatus;
			outcome: Outcome | null;
			hasImage: boolean;
			history: PricePoint[];
		};
		now: Date;
	} = $props();

	const ended = $derived(['resolved', 'cancelled', 'rejected'].includes(market.status));
</script>

<article
	class="group relative flex h-52 flex-col card p-4 transition hover:border-faint/60 hover:shadow-lg hover:shadow-black/5"
>
	<div class="flex items-start gap-3">
		<MarketAvatar {market} />
		<a
			href={resolve('/market/[id]', { id: market.id })}
			class="line-clamp-2 flex-1 leading-snug font-semibold after:absolute after:inset-0"
		>
			{market.question}
		</a>
		{#if !ended}
			<Gauge chance={market.chance} />
		{/if}
	</div>

	{#if !ended}
		<div class="mt-auto pt-2">
			<Sparkline history={market.history} end={now} current={market.chance} />
		</div>
	{/if}

	<div class="relative mt-auto">
		{#if market.status === 'resolved'}
			<div
				class={[
					'rounded-lg py-2.5 text-center text-sm font-semibold',
					market.outcome === 'yes' ? 'bg-yes/12 text-yes' : 'bg-no/12 text-no'
				]}
			>
				Resolved {outcomeLabel(market.outcome!)}
			</div>
		{:else if market.status === 'cancelled' || market.status === 'rejected'}
			<div
				class="rounded-lg bg-subtle py-2.5 text-center text-sm font-semibold text-muted capitalize"
			>
				{market.status}
			</div>
		{:else if market.status === 'open' && now < market.closesAt}
			<div class="grid grid-cols-2 gap-2">
				<a href={resolve('/market/[id]?outcome=yes', { id: market.id })} class="btn-yes">
					Buy Yes
				</a>
				<a href={resolve('/market/[id]?outcome=no', { id: market.id })} class="btn-no">Buy No</a>
			</div>
		{:else}
			<div class="flex h-9 items-center justify-center rounded-lg bg-subtle">
				<StatusBadge status={market.status} closed={now >= market.closesAt} />
			</div>
		{/if}
		<div class="mt-3 flex justify-between text-xs text-muted">
			<span>{volume(market.volume)} Vol.</span>
			<span>
				{ended ? 'Ended' : 'Ends'}
				{date(market.closesAt)}
			</span>
		</div>
	</div>
</article>
