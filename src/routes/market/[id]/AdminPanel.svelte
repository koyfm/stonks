<script lang="ts">
	import { enhance } from '$app/forms';
	import { Ban, ShieldAlert, Trash2 } from '@lucide/svelte';
	import { AlertDialog } from 'bits-ui';

	let { status, message }: { status: string; message: string | null } = $props();

	let open = $state<'cancel' | 'delete' | null>(null);
	const unresolved = $derived(status !== 'resolved' && status !== 'cancelled');

	const copy = {
		cancel: {
			title: 'Cancel this market?',
			body: 'Trading stops for good. Open orders are released, everyone gets back what they paid for the shares they hold, and any resolution bonds are returned.',
			button: 'Cancel market'
		},
		delete: {
			title: 'Delete this market?',
			body: 'The market, its order book and its trade history are removed permanently.',
			button: 'Delete market'
		}
	};
</script>

<section class="mt-4 card border-dashed p-4">
	<h2 class="flex items-center gap-1.5 text-sm font-semibold">
		<ShieldAlert class="size-4 text-warn" /> Admin
	</h2>
	<div class="mt-3 grid gap-2">
		{#if unresolved}
			<button type="button" class="btn-secondary w-full" onclick={() => (open = 'cancel')}>
				<Ban class="size-4" /> Cancel market
			</button>
		{/if}
		<button
			type="button"
			class="btn-secondary w-full text-no hover:border-no hover:bg-no/10"
			onclick={() => (open = 'delete')}
		>
			<Trash2 class="size-4" /> Delete market
		</button>
	</div>
	{#if message}<p class="mt-3 notice-error">{message}</p>{/if}
</section>

<AlertDialog.Root open={open !== null} onOpenChange={(o) => !o && (open = null)}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
		<AlertDialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
		>
			{#if open}
				{@const c = copy[open]}
				<AlertDialog.Title class="text-lg font-semibold">{c.title}</AlertDialog.Title>
				<AlertDialog.Description class="mt-2 text-sm text-muted">
					{c.body}
					{#if open === 'delete'}
						{unresolved
							? 'Everyone is refunded first, the same as when cancelling.'
							: 'Payouts that were already made are kept.'}
					{/if}
				</AlertDialog.Description>
				<form
					method="post"
					action={open === 'cancel' ? '?/cancelMarket' : '?/deleteMarket'}
					use:enhance={() => {
						open = null;
						return ({ update }) => update();
					}}
					class="mt-6 flex justify-end gap-2"
				>
					<AlertDialog.Cancel type="button" class="btn-secondary">Keep it</AlertDialog.Cancel>
					<button class="btn bg-no text-white hover:brightness-110">{c.button}</button>
				</form>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
