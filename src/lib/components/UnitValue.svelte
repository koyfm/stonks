<script lang="ts">
	import Gem from './Gem.svelte';
	import Rep from './Rep.svelte';
	import { credits, trend } from '#lib/format.ts';
	import type { SettingUnit } from '#lib/settings.ts';
	import { Clock } from '@lucide/svelte';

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
	{#if unit === 'credits'}
		<Gem class="size-3.5" />
	{:else if unit === 'reputation'}
		<Rep class="size-3.5" />
	{:else if unit === 'hours'}
		<Clock class="inline size-3.5 align-[-0.15em] text-muted" />
	{/if}
	{sign}{number}{unit === 'hours' ? 'h' : ''}
</span>
