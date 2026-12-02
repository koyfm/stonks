<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import Gem from '#lib/components/Gem.svelte';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import { credits, dateTime } from '#lib/format.ts';
	import { outcomePrice } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let {
		trades
	}: {
		trades: {
			name: string;
			side: string;
			outcome: Outcome;
			yesPrice: number;
			shares: number;
			createdAt: Date;
		}[];
	} = $props();
</script>

{#if trades.length}
	<section class="card">
		<h2 class="border-b border-line px-4 py-3 card-title">Recent trades</h2>
		<ul class="divide-y divide-line text-sm">
			{#each trades as t, i (i)}
				{@const price = outcomePrice(t.outcome, t.yesPrice)}
				<li class="flex justify-between gap-4 px-4 py-2.5">
					<span>
						<span class="font-medium">{t.name}</span>
						{t.side === 'buy' ? 'bought' : 'sold'}
						{credits(t.shares)}
						<OutcomeTag outcome={t.outcome} />
						at <Gem class="size-3.5" />
						{price}
						<span class="text-muted">
							(<Gem class="size-3.5" />
							{credits(price * t.shares)})
						</span>
					</span>
					<span class="whitespace-nowrap text-muted">
						<Clock class="inline size-3.5 align-[-0.15em]" />
						{dateTime(t.createdAt)}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}
