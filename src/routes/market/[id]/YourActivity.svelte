<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import { SHARE_PAYOUT } from '#lib/config.ts';
	import { credits } from '#lib/format.ts';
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
						{credits(p.shares)} shares
						<span class="text-muted">
							· avg. {(p.cost / p.shares).toFixed(1)}
							<Gem class="size-3.5" />
						</span>
					</span>
					{#if market.status === 'resolved'}
						<span
							class={['font-semibold', market.outcome === p.outcome ? 'text-yes' : 'text-muted']}
						>
							{#if market.outcome === p.outcome}Won {credits(p.shares * SHARE_PAYOUT)}
								<Gem class="size-3.5" />{:else}Lost{/if}
						</span>
					{:else}
						<span class="text-muted">
							Pays {credits(p.shares * SHARE_PAYOUT)}
							<Gem class="size-3.5" /> if {outcomeLabel(p.outcome)}
						</span>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}
