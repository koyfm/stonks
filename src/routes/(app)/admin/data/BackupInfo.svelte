<script lang="ts">
	import { schemaStatus, type BackupSummary } from '#lib/backup.ts';
	import { dateTime } from '#lib/format.ts';
	import { Clock } from '@lucide/svelte';

	let { summary, schemas }: { summary: BackupSummary; schemas: string[] } = $props();

	const status = $derived(schemaStatus(summary.schema, schemas));
	const details = $derived(
		[
			summary.appVersion && `stonks ${summary.appVersion}`,
			`schema ${summary.schema}`,
			summary.users !== undefined && `${summary.users} users`,
			summary.markets !== undefined && `${summary.markets} markets`
		].filter(Boolean)
	);
</script>

<div class="text-sm">
	<div class="font-medium">
		<Clock class="inline size-3.5 align-[-0.15em] text-muted" />
		{dateTime(summary.exportedAt)}
	</div>
	<div class="text-muted">{details.join(' · ')}</div>
	{#if status === 'older'}
		<p class="mt-1 text-warn">From an older version. It will be upgraded while importing.</p>
	{:else if status === 'newer'}
		<p class="mt-1 text-no">From a newer version of stonks than this server runs.</p>
	{/if}
</div>
