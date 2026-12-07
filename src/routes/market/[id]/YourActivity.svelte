<script lang="ts">
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import { SHARE_PAYOUT } from '#lib/config.ts';
	import { count, money, price } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { MarketStatus, Outcome } from '#lib/server/db/market.schema.ts';

	let {
		market,
		positions
	}: {
		market: { status: MarketStatus; outcome: Outcome | null };
		positions: { outcome: Outcome; shares: number; cost: number }[];
	} = $props();
</script>

{#if positions.length}
	<section class="card">
		<h2 class="border-b border-line px-4 py-3 card-title">Your activity</h2>
		<div class="divide-y divide-line text-sm">
			{#each positions as p (p.outcome)}
				<div class="flex items-center justify-between gap-4 px-4 py-3">
					<span>
						<OutcomeTag outcome={p.outcome} />
						{count(p.shares)} shares
						<span class="text-muted">· avg. {price(p.cost / p.shares)}</span>
					</span>
					{#if market.status === 'resolved'}
						<span
							class={['font-semibold', market.outcome === p.outcome ? 'text-yes' : 'text-muted']}
						>
							{#if market.outcome === p.outcome}Won {money(
									Math.round(p.shares * SHARE_PAYOUT)
								)}{:else}Lost{/if}
						</span>
					{:else}
						<span class="text-muted">
							Pays {money(Math.round(p.shares * SHARE_PAYOUT))} if {outcomeLabel(p.outcome)}
						</span>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}
