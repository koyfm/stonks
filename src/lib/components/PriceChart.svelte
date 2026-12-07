<script lang="ts">
	import { dateTime, percent, shortDate, time } from '#lib/format.ts';
	import { priceWindow, ranges, type PricePoint, type Range } from '#lib/history.ts';
	import { curveMonotoneX } from 'd3-shape';
	import { Area, AreaChart, LinearGradient, Tooltip, type ChartState } from 'layerchart';
	import type { Snippet } from 'svelte';

	let {
		history,
		end,
		current,
		hovered = $bindable(null),
		class: className,
		children,
		footer
	}: {
		history: PricePoint[];
		end: Date;
		current?: number;
		hovered?: PricePoint | null;
		class?: string;
		children?: Snippet;
		footer?: Snippet;
	} = $props();

	let range = $state<Range>('All');
	let context = $state<ChartState<PricePoint>>();

	const points = $derived(priceWindow(history, { end, span: ranges[range], current }));

	function tickFormat() {
		const first = points[0];
		const last = points.at(-1);
		if (first && last && last.t.getTime() - first.t.getTime() < ranges['1D']) return time;
		return shortDate;
	}

	$effect(() => {
		hovered = (context?.tooltip.data as PricePoint | undefined) ?? null;
	});
</script>

<section class={['flex flex-col', className]}>
	{@render children?.()}
	{#if points.length > 0}
		<div class="relative min-h-20 flex-1" data-testid="price-chart">
			<div class="absolute inset-0">
				<AreaChart
					bind:context
					data={points}
					x="t"
					y="price"
					yDomain={[0, 100]}
					padding={{ top: 12, right: 36, bottom: 24, left: 0 }}
					axis="x"
					grid={false}
					props={{
						xAxis: { ticks: 4, format: tickFormat() },
						highlight: { points: { r: 4, class: 'fill-accent stroke-2 stroke-surface' } }
					}}
				>
					{#snippet belowMarks({ context })}
						{#each [25, 50, 75] as tick (tick)}
							<line
								x1={0}
								x2={context.width}
								y1={context.yScale(tick)}
								y2={context.yScale(tick)}
								class="stroke-line"
								stroke-dasharray="2 4"
							/>
							<text
								x={context.width + 6}
								y={context.yScale(tick)}
								dy="0.32em"
								class="fill-faint text-[11px]"
							>
								{tick}%
							</text>
						{/each}
					{/snippet}
					{#snippet marks()}
						<LinearGradient class="from-accent/25 to-accent/0" vertical>
							{#snippet children({ gradient })}
								<Area
									curve={curveMonotoneX}
									fill={gradient}
									line={{ class: 'stroke-accent stroke-2', curve: curveMonotoneX }}
								/>
							{/snippet}
						</LinearGradient>
					{/snippet}
					{#snippet tooltip()}
						<Tooltip.Root
							y={0}
							anchor="top"
							contained="container"
							variant="none"
							class="rounded-md bg-fg px-2 py-1 text-xs font-semibold whitespace-nowrap text-page"
						>
							{#if hovered}
								{percent(hovered.price)} · {dateTime(hovered.t)}
							{/if}
						</Tooltip.Root>
					{/snippet}
				</AreaChart>
			</div>
		</div>
	{:else}
		<div class="flex min-h-20 flex-1 items-center justify-center text-sm text-muted">
			No trades yet
		</div>
	{/if}

	<div class="mt-3 flex flex-wrap items-center justify-between gap-2">
		<div class="text-sm text-muted">{@render footer?.()}</div>
		<div class="flex gap-1">
			{#each Object.keys(ranges) as Range[] as r (r)}
				<button
					type="button"
					class={[
						'rounded-md px-2.5 py-1 text-xs font-semibold',
						r === range ? 'bg-subtle text-fg' : 'text-muted hover:text-fg'
					]}
					aria-pressed={r === range}
					onclick={() => (range = r)}
				>
					{r}
				</button>
			{/each}
		</div>
	</div>
</section>
