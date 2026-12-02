<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import { SHARE_PAYOUT } from '#lib/config.ts';
	import { credits } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { MarketStatus, Outcome } from '#lib/server/db/market.schema.ts';
	import { X } from '@lucide/svelte';
	import { enhance } from '$app/forms';

	let {
		market,
		positions,
		orders
	}: {
		market: { status: MarketStatus; outcome: Outcome | null };
		positions: { outcome: Outcome; shares: number; cost: number }[];
		orders: {
			id: number;
			side: string;
			outcome: Outcome;
			price: number;
			shares: number;
			remaining: number;
		}[];
	} = $props();
</script>

{#if positions.length || orders.length}
	<section class="card">
		<h2 class="border-b border-line px-4 py-3 card-title">Your activity</h2>
		<div class="divide-y divide-line text-sm">
			{#each positions as p (p.outcome)}
				<div class="flex items-center justify-between gap-4 px-4 py-3">
					<span>
						<OutcomeTag outcome={p.outcome} />
						{credits(p.shares)} shares
						<span class="text-muted">· avg. {(p.cost / p.shares).toFixed(1)}</span>
					</span>
					{#if market.status === 'resolved'}
						<span
							class={['font-semibold', market.outcome === p.outcome ? 'text-yes' : 'text-muted']}
						>
							{#if market.outcome === p.outcome}Won <Gem class="size-3.5" />
								{credits(p.shares * SHARE_PAYOUT)}{:else}Lost{/if}
						</span>
					{:else}
						<span class="text-muted">
							Pays <Gem class="size-3.5" />
							{credits(p.shares * SHARE_PAYOUT)} if {outcomeLabel(p.outcome)}
						</span>
					{/if}
				</div>
			{/each}
			{#each orders as o (o.id)}
				<div class="flex items-center justify-between gap-4 px-4 py-3">
					<span>
						<span class="text-muted capitalize">Limit {o.side}</span>
						<OutcomeTag outcome={o.outcome} />
						· {credits(o.remaining)}{o.remaining !== o.shares ? ` of ${credits(o.shares)}` : ''}
						at <Gem class="size-3.5" />
						{o.price}
						<span class="text-muted">
							(<Gem class="size-3.5" />
							{credits(o.remaining * o.price)})
						</span>
					</span>
					<form method="post" action="?/cancel" use:enhance>
						<input type="hidden" name="orderId" value={o.id} />
						<button
							class="btn-secondary px-2.5 py-1 text-xs hover:border-no hover:bg-no/10 hover:text-no"
						>
							<X class="size-3.5" /> Cancel
						</button>
					</form>
				</div>
			{/each}
		</div>
	</section>
{/if}
