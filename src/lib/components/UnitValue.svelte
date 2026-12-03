<script lang="ts">
	import { credits, trend } from '#lib/format.ts';
	import type { SettingUnit } from '#lib/settings.ts';
	import { unitIcons } from './unit-icons.ts';

	let {
		value,
		unit,
		signed = false
	}: { value: number | string; unit?: SettingUnit; signed?: boolean } = $props();

	const sign = $derived(signed && typeof value === 'number' ? (value < 0 ? '−' : '+') : '');
	const number = $derived(typeof value === 'number' ? credits(Math.abs(value)) : value);
</script>

<span
	class={[
		'font-semibold whitespace-nowrap tabular-nums',
		signed && typeof value === 'number' && trend(value)
	]}
>
	{#if unit}
		{@const Icon = unitIcons[unit]}
		<Icon class="inline size-3.5 align-[-0.15em] text-muted" />
	{/if}
	{sign}{number}{unit === 'hours' ? 'h' : ''}
</span>
