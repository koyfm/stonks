<script lang="ts">
	import { percent } from '#lib/format.ts';

	let { chance }: { chance: number } = $props();

	const length = Math.PI * 20;
</script>

<div class="relative -mt-1 flex w-14 shrink-0 flex-col items-center">
	<svg viewBox="0 0 48 28" class="w-14" aria-hidden="true">
		<path
			d="M4 24 A20 20 0 0 1 44 24"
			fill="none"
			class="stroke-subtle"
			stroke-width="4"
			stroke-linecap="round"
		/>
		<path
			d="M4 24 A20 20 0 0 1 44 24"
			fill="none"
			class={chance >= 50 ? 'stroke-yes' : 'stroke-no'}
			stroke-width="4"
			stroke-linecap="round"
			stroke-dasharray="{(length * chance) / 100} {length}"
		/>
	</svg>
	<span class="absolute top-3.5 text-sm font-semibold">{percent(chance)}</span>
	<span class="text-[10px] text-muted">chance</span>
</div>
