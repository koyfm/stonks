<script lang="ts">
	import { count, money, trend } from '#lib/format.ts';
	import type { SettingUnit } from '#lib/settings.ts';
	import { unitIcons } from './unit-icons.ts';

	let {
		value,
		unit,
		signed = false
	}: { value: number | string; unit?: SettingUnit; signed?: boolean } = $props();

	const sign = $derived(signed && typeof value === 'number' ? (value < 0 ? '−' : '+') : '');
	const number = $derived(
		typeof value !== 'number'
			? value
			: unit === 'credits'
				? money(Math.abs(value))
				: count(Math.abs(value))
	);
</script>

<span
	class={[
		'font-semibold whitespace-nowrap tabular-nums',
		signed && typeof value === 'number' && trend(value)
	]}
>
	{sign}{number}{unit === 'hours' ? 'h' : ''}
	{#if unit && unit !== 'credits'}
		{@const Icon = unitIcons[unit]}
		<Icon class="inline size-3.5 align-[-0.15em] text-muted" />
	{/if}
</span>
