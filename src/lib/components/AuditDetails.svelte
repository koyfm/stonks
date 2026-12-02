<script lang="ts">
	import UnitValue from './UnitValue.svelte';
	import type { AuditDetails } from '#lib/audit.ts';
	import { ArrowRight } from '@lucide/svelte';

	let { details }: { details: AuditDetails } = $props();
</script>

<span class="inline-flex flex-wrap items-center gap-x-1.5">
	<span>{details.label}</span>
	{#if 'from' in details}
		<UnitValue value={details.from} unit={details.unit} />
		<ArrowRight class="size-3.5 text-faint" />
		<UnitValue value={details.to} unit={details.unit} />
	{:else if 'amount' in details}
		<UnitValue value={details.amount} unit={details.unit} signed />
	{:else if details.note}
		<span class="text-muted">{details.note}</span>
	{/if}
</span>
