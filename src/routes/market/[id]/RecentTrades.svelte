<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { count, dateTime, money, price } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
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
						<span class={['font-semibold', t.outcome === 'yes' ? 'text-yes' : 'text-no']}>
							{count(Math.max(1, Math.round(t.shares)))}
							{outcomeLabel(t.outcome)}
						</span>
						at {price(t.credits / t.shares)}
						<span class="text-muted">({money(t.credits)})</span>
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
