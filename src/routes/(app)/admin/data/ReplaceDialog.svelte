<script lang="ts">
	import { schemaStatus, type ReplaceRequest } from '#lib/backup.ts';
	import { LoaderCircle, Upload } from '@lucide/svelte';
	import { AlertDialog } from 'bits-ui';
	import BackupInfo from './BackupInfo.svelte';

	let {
		request,
		schemas,
		busy,
		error,
		onclose
	}: {
		request: ReplaceRequest | null;
		schemas: string[];
		busy: boolean;
		error: string | null;
		onclose: () => void;
	} = $props();

	const importable = $derived(
		request?.summary && schemaStatus(request.summary.schema, schemas) !== 'newer'
	);
</script>

<AlertDialog.Root open={request !== null} onOpenChange={(open) => !open && !busy && onclose()}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
		<AlertDialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
		>
			{#if request}
				<AlertDialog.Title class="text-lg font-semibold">{request.title}</AlertDialog.Title>
				{#if request.summary}
					<AlertDialog.Description class="mt-2 text-sm text-muted">
						Everything on this server is replaced with this backup and everyone, including you, is
						logged out. A backup of the current data is saved first, so you can undo this.
					</AlertDialog.Description>
					<div class="mt-4 rounded-lg border border-line bg-subtle/50 px-4 py-3">
						<BackupInfo summary={request.summary} {schemas} />
					</div>
				{:else}
					<AlertDialog.Description class="mt-2 text-sm text-no">
						This file isn’t a stonks backup.
					</AlertDialog.Description>
				{/if}
				{#if error}
					<p class="mt-4 notice-error">{error}</p>
				{/if}
				<div class="mt-6 flex justify-end gap-2">
					<AlertDialog.Cancel type="button" class="btn-secondary" disabled={busy}>
						{importable ? 'Cancel' : 'Close'}
					</AlertDialog.Cancel>
					{#if importable}
						<button form={request.formId} class="btn-no" disabled={busy}>
							{#if busy}
								<LoaderCircle class="size-4 animate-spin" /> Importing…
							{:else}
								<Upload class="size-4" /> Replace all data
							{/if}
						</button>
					{/if}
				</div>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
