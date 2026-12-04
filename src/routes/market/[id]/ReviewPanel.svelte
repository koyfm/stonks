<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, X } from '@lucide/svelte';

	let {
		status,
		rejectionReason,
		canApprove,
		message
	}: {
		status: 'pending' | 'rejected';
		rejectionReason: string | null;
		canApprove: boolean;
		message: string | null;
	} = $props();
</script>

<section class="card p-4">
	<h2 class="card-title">Approval</h2>
	{#if status === 'rejected'}
		<p class="mt-2 text-sm text-no">This market was rejected.</p>
		{#if rejectionReason}
			<p class="mt-1 text-sm text-muted">Reason: {rejectionReason}</p>
		{/if}
	{:else}
		<p class="mt-2 text-sm text-muted">
			This market is awaiting approval. Only its creator and approvers can see it.
		</p>
		{#if canApprove}
			<form method="post" action="?/approve" use:enhance class="mt-3">
				<button class="btn-yes w-full py-2.5"><Check class="size-4" /> Approve</button>
			</form>
			<form method="post" action="?/reject" use:enhance class="mt-3 grid gap-2">
				<input
					name="reason"
					maxlength="200"
					placeholder="Reason (optional)"
					aria-label="Rejection reason"
					class="input"
				/>
				<button class="btn-no w-full py-2.5"><X class="size-4" /> Reject</button>
			</form>
		{/if}
	{/if}
	{#if message}<p class="mt-3 notice-error">{message}</p>{/if}
</section>
