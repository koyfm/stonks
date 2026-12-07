<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import { Clock } from '@lucide/svelte';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import { credits, dateTime } from '#lib/format.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let {
		trades
	}: {
		trades: {
			name: string;
			side: string;
			outcome: Outcome;
			shares: number;
			credits: number;
			createdAt: Date;
		}[];
	} = $props();
</script>

{#if trades.length}
	<section class="card">
		<h2 class="border-b border-line px-4 py-3 card-title">Recent trades</h2>
		<ul class="divide-y divide-line text-sm">
			{#each trades as t, i (i)}
				<li class="flex justify-between gap-4 px-4 py-2.5">
					<span>
						<span class="font-medium">{t.name}</span>
						{t.side === 'buy' ? 'bought' : 'sold'}
						{credits(t.shares)}
						<OutcomeTag outcome={t.outcome} />
						for {credits(t.credits)}
						<Gem class="size-3.5" />
						<span class="text-muted">
							(~{(t.credits / t.shares).toFixed(1)}
							<Gem class="size-3.5" /> each)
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
