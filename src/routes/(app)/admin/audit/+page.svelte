<script lang="ts">
	import AuditDetails from '#lib/components/AuditDetails.svelte';
	import { dateTime } from '#lib/format.ts';
	import { Clock } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="overflow-x-auto card px-4">
	<table class="w-full text-sm">
		<thead class="border-b border-line text-left text-muted">
			<tr>
				<th class="py-3 font-medium">When</th>
				<th class="font-medium">Admin</th>
				<th class="font-medium">User</th>
				<th class="font-medium">Change</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-line">
			{#each data.audit as entry (entry.id)}
				<tr>
					<td class="py-3 whitespace-nowrap text-muted">
						<Clock class="inline size-3.5 align-[-0.15em]" />
						{dateTime(entry.createdAt)}
					</td>
					<td class="whitespace-nowrap">{entry.actor?.name ?? 'Deleted user'}</td>
					<td class="whitespace-nowrap">
						{#if entry.target}
							<a
								href={resolve('/(app)/admin/users/[id]', { id: entry.target.id })}
								class="hover:underline"
							>
								{entry.target.name}
							</a>
						{:else}
							<span class="text-muted">—</span>
						{/if}
					</td>
					<td><AuditDetails details={entry.details} /></td>
				</tr>
			{:else}
				<tr><td colspan="4" class="py-12 text-center text-muted">No admin changes yet.</td></tr>
			{/each}
		</tbody>
	</table>
</div>
