<script lang="ts">
	import type { Level } from '#lib/estimate.ts';
	import { credits } from '#lib/format.ts';
	import { outcomeLabel, outcomePrice } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let {
		book,
		lastPrice
	}: {
		book: Record<Outcome, { asks: Level[]; bids: Level[] }>;
		lastPrice: number | null;
	} = $props();

	let outcome = $state<Outcome>('yes');

	const side = $derived(book[outcome]);
	const asks = $derived(side.asks.slice(0, 8).reverse());
	const bids = $derived(side.bids.slice(0, 8));
	const largest = $derived(Math.max(1, ...[...asks, ...bids].map((l) => l.shares)));
	const spread = $derived(
		side.asks[0] && side.bids[0] ? side.asks[0].price - side.bids[0].price : null
	);
	const last = $derived(lastPrice === null ? null : outcomePrice(outcome, lastPrice));
</script>

<section class="card">
	<div class="flex items-center justify-between border-b border-line px-4 pt-4">
		<h2 class="pb-2.5 card-title">Order Book</h2>
		<div class="flex gap-4 text-sm">
			{#each ['yes', 'no'] as const as o (o)}
				<button
					type="button"
					class={['tab', outcome === o && 'tab-active']}
					onclick={() => (outcome = o)}
				>
					Trade {outcomeLabel(o)}
				</button>
			{/each}
		</div>
	</div>

	<table class="w-full text-sm">
		<thead class="text-xs text-muted uppercase">
			<tr>
				<th class="w-1/2 px-4 py-2 text-left font-medium">
					Trade {outcomeLabel(outcome)}
				</th>
				<th class="px-4 py-2 text-right font-medium">Price</th>
				<th class="px-4 py-2 text-right font-medium">Shares</th>
				<th class="px-4 py-2 text-right font-medium">Total</th>
			</tr>
		</thead>
		<tbody>
			{#each asks as level, i (level.price)}
				<tr class="hover:bg-no/5">
					<td class="relative px-4 py-1">
						<div
							class="h-6 rounded-sm bg-no/12"
							style:width="{(level.shares / largest) * 100}%"
						></div>
						{#if i === asks.length - 1}
							<span class="absolute top-1.5 left-5 rounded bg-no px-1.5 text-xs text-white">
								Asks
							</span>
						{/if}
					</td>
					<td class="px-4 text-right font-medium text-no">{level.price}</td>
					<td class="px-4 text-right">{credits(level.shares)}</td>
					<td class="px-4 text-right">{credits(level.shares * level.price)}</td>
				</tr>
			{:else}
				<tr><td colspan="4" class="px-4 py-3 text-center text-faint">No asks</td></tr>
			{/each}

			<tr class="border-y border-line text-xs text-muted">
				<td class="px-4 py-2">Last: {last ?? '–'}</td>
				<td colspan="3" class="px-4 py-2 text-right">Spread: {spread ?? '–'}</td>
			</tr>

			{#each bids as level, i (level.price)}
				<tr class="hover:bg-yes/5">
					<td class="relative px-4 py-1">
						<div
							class="h-6 rounded-sm bg-yes/12"
							style:width="{(level.shares / largest) * 100}%"
						></div>
						{#if i === 0}
							<span class="absolute top-1.5 left-5 rounded bg-yes px-1.5 text-xs text-white">
								Bids
							</span>
						{/if}
					</td>
					<td class="px-4 text-right font-medium text-yes">{level.price}</td>
					<td class="px-4 text-right">{credits(level.shares)}</td>
					<td class="px-4 text-right">{credits(level.shares * level.price)}</td>
				</tr>
			{:else}
				<tr><td colspan="4" class="px-4 py-3 text-center text-faint">No bids</td></tr>
			{/each}
		</tbody>
	</table>
</section>
