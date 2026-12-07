<script lang="ts">
	import { dateTime, percent, shortDate, time } from '#lib/format.ts';
	import { priceAt, priceWindow, ranges, type PricePoint, type Range } from '#lib/history.ts';
	import { curveMonotoneX } from 'd3-shape';
	import { Area, AreaChart, LinearGradient } from 'layerchart';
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
	let pointer = $state<{ x: number; y: number; point: PricePoint } | null>(null);
	let plot = $state<HTMLDivElement>();

	const points = $derived(priceWindow(history, { end, span: ranges[range], current }));

	const yAxis = $derived.by(() => {
		const prices = points.map((p) => p.price);
		const low = Math.min(...prices);
		const high = Math.max(...prices);
		const pad = Math.max((high - low) * 0.2, 2);
		const step = [1, 2, 5, 10, 25].find((s) => (high - low + 2 * pad) / s <= 4) ?? 25;
		const min = Math.max(0, Math.floor((low - pad) / step) * step);
		const max = Math.min(100, Math.ceil((high + pad) / step) * step);
		const ticks = [];
		for (let t = min + step; t < max; t += step) ticks.push(t);
		return { domain: [min, max], ticks };
	});

	function tickFormat() {
		const first = points[0];
		const last = points.at(-1);
		if (first && last && last.t.getTime() - first.t.getTime() < ranges['1D']) return time;
		return shortDate;
	}

	$effect(() => {
		hovered = pointer?.point ?? null;
	});

	function lineY(x: number) {
		const path = plot?.querySelector<SVGPathElement>('path.stroke-accent');
		if (!path) return null;
		let lo = 0;
		let hi = path.getTotalLength();
		for (let i = 0; i < 20; i++) {
			const mid = (lo + hi) / 2;
			if (path.getPointAtLength(mid).x < x) lo = mid;
			else hi = mid;
		}
		return path.getPointAtLength(hi).y;
	}
</script>

<section class={['flex flex-col', className]}>
	{@render children?.()}
	{#if points.length > 0}
		<div class="relative min-h-20 flex-1" data-testid="price-chart">
			<div class="absolute inset-0" bind:this={plot}>
				{#if pointer}
					<div
						class="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md bg-fg px-2 py-1 text-xs font-semibold whitespace-nowrap text-page"
						style:left="clamp(4.5rem, {pointer.x}px, calc(100% - 4.5rem))"
					>
						{percent(pointer.point.price)} · {dateTime(pointer.point.t)}
					</div>
				{/if}
				<AreaChart
					data={points}
					x="t"
					y="price"
					yDomain={yAxis.domain}
					padding={{ top: 12, right: 36, bottom: 24, left: 0 }}
					axis="x"
					grid={false}
					tooltipContext={false}
					props={{ xAxis: { ticks: 4, format: tickFormat() } }}
				>
					{#snippet belowMarks({ context })}
						{#each yAxis.ticks as tick (tick)}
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
					{#snippet marks({ context })}
						<LinearGradient class="from-accent/25 to-accent/0" vertical>
							{#snippet children({ gradient })}
								<Area
									curve={curveMonotoneX}
									fill={gradient}
									y0={() => yAxis.domain[0]}
									line={{ class: 'stroke-accent stroke-2', curve: curveMonotoneX }}
								/>
							{/snippet}
						</LinearGradient>
						{#if pointer}
							<line
								x1={pointer.x}
								x2={pointer.x}
								y1={0}
								y2={context.height}
								class="stroke-faint"
								stroke-dasharray="2 3"
							/>
							<circle
								cx={pointer.x}
								cy={pointer.y}
								r={4}
								class="fill-accent stroke-surface stroke-2"
							/>
						{/if}
						<rect
							width={context.width}
							height={context.height}
							fill="transparent"
							role="presentation"
							onpointermove={(e) => {
								const x = Math.max(0, Math.min(context.width, e.offsetX));
								const t = context.xScale.invert?.(x) as Date | undefined;
								const at = t && (priceAt(history, t) ?? points[0]);
								if (!t || !at) return;
								const point = { t, price: at.price };
								pointer = { x, y: lineY(x) ?? (context.yScale(point.price) as number), point };
							}}
							onpointerleave={() => (pointer = null)}
						/>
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
