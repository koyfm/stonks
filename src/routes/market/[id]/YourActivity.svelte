<script lang="ts">
	import { sellValue, type Pool } from '#lib/amm.ts';
	import { SHARE_PAYOUT } from '#lib/config.ts';
	import { count, money, price, signedMoney, trend } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { MarketStatus, Outcome } from '#lib/server/db/market.schema.ts';

	let {
		market,
		pool,
		positions
	}: {
		market: { status: MarketStatus; outcome: Outcome | null };
		pool: Pool;
		positions: { outcome: Outcome; shares: number; cost: number }[];
	} = $props();

	const rows = $derived(
		positions.map((p) => {
			const value =
				market.status === 'resolved'
					? market.outcome === p.outcome
						? Math.round(p.shares * SHARE_PAYOUT)
						: 0
					: sellValue(pool, p.outcome, p.shares);
			return { ...p, value };
		})
	);
	const totalShares = $derived(rows.reduce((sum, p) => sum + p.shares, 0));
</script>

{#if rows.length}
	<section class="card p-4">
		<h2 class="card-title">Your position</h2>

		<div class="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
			{#each rows as p (p.outcome)}
				<div
					class={p.outcome === 'yes' ? 'bg-yes' : 'bg-no'}
					style:width="{(p.shares / totalShares) * 100}%"
				></div>
			{/each}
		</div>

		<table class="mt-4 w-full text-sm">
			<thead class="text-xs text-muted">
				<tr>
					<th class="pb-2 text-left font-normal">Outcome</th>
					<th class="pb-2 text-right font-normal">Shares</th>
					<th class="pb-2 text-right font-normal">Avg.</th>
					<th class="pb-2 text-right font-normal">Value</th>
				</tr>
			</thead>
			<tbody class="tabular-nums">
				{#each rows as p (p.outcome)}
					<tr class="border-t border-line">
						<td class={['py-2.5 font-semibold', p.outcome === 'yes' ? 'text-yes' : 'text-no']}>
							{outcomeLabel(p.outcome)}
						</td>
						<td class="py-2.5 text-right">{count(p.shares)}</td>
						<td class="py-2.5 text-right">{price(p.cost / p.shares)}</td>
						<td class="py-2.5 text-right">
							<span class="font-semibold">{money(p.value)}</span>
							<span class={['ml-1 text-xs', trend(p.value - p.cost)]}>
								{signedMoney(p.value - p.cost)}
							</span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}
