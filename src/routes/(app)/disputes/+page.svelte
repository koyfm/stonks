<script lang="ts">
	import { resolve } from '$app/paths';
	import { dateTime } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1 class="text-2xl font-bold">Disputes</h1>
<p class="mt-1 text-sm text-muted">Proposals that were disputed and need a resolver’s decision.</p>

<ul class="mt-6 space-y-3">
	{#each data.disputes as { market, resolution } (market.id)}
		<li>
			<a href={resolve('/market/[id]', { id: market.id })} class="block card p-4 hover:shadow-md">
				<div class="font-semibold">{market.question}</div>
				<div class="mt-1 text-sm text-muted">
					Proposed {outcomeLabel(resolution.outcome)} · disputed
					{resolution.disputedAt && dateTime(resolution.disputedAt)}
				</div>
			</a>
		</li>
	{:else}
		<li class="py-12 text-center text-muted">No open disputes.</li>
	{/each}
</ul>
