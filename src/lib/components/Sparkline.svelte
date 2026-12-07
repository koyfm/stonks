<script lang="ts">
	import { priceWindow, type PricePoint } from '#lib/history.ts';
	import { curveMonotoneX } from 'd3-shape';
	import { Area, AreaChart, LinearGradient } from 'layerchart';

	let { history, end, current }: { history: PricePoint[]; end: Date; current?: number } = $props();

	const points = $derived(priceWindow(history, { end, span: null, current }));

	const yDomain = $derived(domain());

	function domain(): [number, number] {
		const prices = points.map((p) => p.price);
		if (prices.length === 0) return [0, 100];
		const low = Math.max(0, Math.min(...prices) - 5);
		const high = Math.min(100, Math.max(...prices) + 5);
		return [low, high];
	}
</script>

{#if points.length > 0}
	<div class="pointer-events-none h-10" aria-hidden="true">
		<AreaChart
			data={points}
			x="t"
			y="price"
			{yDomain}
			axis={false}
			grid={false}
			tooltipContext={false}
			padding={{ top: 4, bottom: 4, left: 0, right: 0 }}
		>
			{#snippet marks()}
				<LinearGradient class="from-accent/20 to-accent/0" vertical>
					{#snippet children({ gradient })}
						<Area
							curve={curveMonotoneX}
							y0={() => yDomain[0]}
							fill={gradient}
							line={{ class: 'stroke-accent stroke-[1.5]', curve: curveMonotoneX }}
						/>
					{/snippet}
				</LinearGradient>
			{/snippet}
		</AreaChart>
	</div>
{/if}
