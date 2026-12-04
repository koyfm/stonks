<script lang="ts">
	import { resolve } from '$app/paths';
	import { dateTime } from '#lib/format.ts';
	import { Clock } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1 class="text-2xl font-bold">Approvals</h1>
<p class="mt-1 text-sm text-muted">New markets that need an approver’s decision.</p>

<ul class="mt-6 space-y-3">
	{#each data.markets as market (market.id)}
		<li>
			<a href={resolve('/market/[id]', { id: market.id })} class="block card p-4 hover:shadow-md">
				<div class="font-semibold">{market.question}</div>
				<div class="mt-1 text-sm text-muted">
					Created by {market.creatorName} ·
					<Clock class="inline size-3.5 align-[-0.15em]" />
					{dateTime(market.createdAt)}
				</div>
			</a>
		</li>
	{:else}
		<li class="py-12 text-center text-muted">No markets awaiting approval.</li>
	{/each}
</ul>
