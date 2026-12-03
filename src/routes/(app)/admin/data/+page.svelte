<script lang="ts">
	import { readSummary, type ReplaceRequest } from '#lib/backup.ts';
	import { dateTime, fileSize } from '#lib/format.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Clock, Download, LoaderCircle, Plus, RotateCcw, Trash2, Upload } from '@lucide/svelte';
	import { AlertDialog } from 'bits-ui';
	import { toast } from 'svelte-sonner';
	import ReplaceDialog from './ReplaceDialog.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const kindLabels = { auto: 'Automatic', manual: 'Manual', 'pre-import': 'Before import' };

	let fileInput = $state<HTMLInputElement>();
	let restoreName = $state('');
	let deleting = $state<(typeof data.backups)[number] | null>(null);
	let request = $state<ReplaceRequest | null>(null);
	let busy = $state(false);
	let error = $state<string | null>(null);

	const currentSchema = $derived(data.schemas.at(-1));

	function open(next: ReplaceRequest) {
		error = null;
		request = next;
	}

	function close() {
		request = null;
		if (fileInput) fileInput.value = '';
	}

	async function chooseFile(file: File | undefined) {
		if (!file) return;
		open({ title: 'Import backup?', formId: 'import', summary: await readSummary(file) });
	}

	function restore(backup: (typeof data.backups)[number]) {
		restoreName = backup.name;
		open({
			title: 'Restore backup?',
			formId: 'restore',
			summary: { schema: backup.schema, exportedAt: backup.createdAt }
		});
	}

	const replacing: SubmitFunction = () => {
		busy = true;
		error = null;
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				busy = false;
				error = (result.data?.message as string | undefined) ?? 'Something went wrong';
			} else {
				await update();
			}
		};
	};

	let creating = $state(false);
	const creatingBackup: SubmitFunction = ({ cancel }) => {
		if (creating) {
			cancel();
			toast.error('A backup is already being created.');
			return;
		}
		creating = true;
		return async ({ result, update }) => {
			creating = false;
			if (result.type === 'failure') {
				toast.error(
					(result.data?.message as string | undefined) ?? 'The backup couldn’t be created'
				);
			} else if (result.type === 'error') {
				toast.error('The backup couldn’t be created');
			} else {
				await update();
			}
		};
	};

	const backupPath = (name: string) => resolve('/(app)/admin/data/backups/[name]', { name });
</script>

<section class="max-w-3xl card">
	<header class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
		<h2 class="card-title">Backups</h2>
		<div class="flex flex-wrap justify-end gap-2">
			<form method="post" action="?/backup" use:enhance={creatingBackup}>
				<button class="btn-secondary" disabled={data.writeError !== null}>
					{#if creating}
						<LoaderCircle class="size-4 animate-spin" /> Creating…
					{:else}
						<Plus class="size-4" /> Create backup
					{/if}
				</button>
			</form>
			<button type="button" class="btn-secondary" onclick={() => fileInput?.click()}>
				<Upload class="size-4" /> Import backup
			</button>
		</div>
	</header>

	{#if data.writeError}
		<p class="mx-5 mt-4 notice-error">{data.writeError}</p>
	{:else if data.scheduledBackupError}
		<p class="mx-5 mt-4 notice-error">
			The last automatic backup failed ({dateTime(data.scheduledBackupError.at)}):
			{data.scheduledBackupError.message}
		</p>
	{/if}

	<ul class="divide-y divide-line">
		{#each data.backups as backup (backup.name)}
			<li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
				<span class="w-28 shrink-0">
					<span class="rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-muted">
						{kindLabels[backup.kind]}
					</span>
				</span>
				<span class="min-w-0 flex-1">
					<span class="font-medium whitespace-nowrap">
						<Clock class="inline size-3.5 align-[-0.15em] text-muted" />
						{dateTime(backup.createdAt)}
					</span>
					<span class="block text-xs text-muted">
						{fileSize(backup.size)}
						{#if backup.schema !== currentSchema}
							· schema {backup.schema}
						{/if}
					</span>
				</span>
				<span class="flex gap-2">
					<a
						href={backupPath(backup.name)}
						download
						class="btn-secondary px-2.5 py-1 text-xs"
						aria-label="Download {backup.name}"
					>
						<Download class="size-3.5" /> Download
					</a>
					<button
						type="button"
						class="btn-secondary px-2.5 py-1 text-xs hover:border-no hover:bg-no/10 hover:text-no"
						onclick={() => restore(backup)}
					>
						<RotateCcw class="size-3.5" /> Restore
					</button>
					<button
						type="button"
						class="btn-secondary px-2 py-1 text-xs hover:border-no hover:bg-no/10 hover:text-no"
						aria-label="Delete backup from {dateTime(backup.createdAt)}"
						onclick={() => (deleting = backup)}
					>
						<Trash2 class="size-3.5" />
					</button>
				</span>
			</li>
		{:else}
			<li class="px-5 py-10 text-center text-sm text-muted">
				No backups yet.
				{#if data.settings.backupIntervalHours}
					Automatic backups are saved every {data.settings.backupIntervalHours} hours.
				{/if}
			</li>
		{/each}
	</ul>
	{#if form && 'saved' in form}
		<p class="border-t border-line px-5 py-3 text-sm text-yes">Backup saved.</p>
	{:else if form && 'deleted' in form}
		<p class="border-t border-line px-5 py-3 text-sm text-yes">Backup deleted.</p>
	{/if}
</section>

<form id="restore" method="post" action="?/restore" use:enhance={replacing} hidden>
	<input type="hidden" name="name" value={restoreName} />
</form>

<form
	id="import"
	method="post"
	action="?/import"
	enctype="multipart/form-data"
	use:enhance={replacing}
	hidden
>
	<input
		bind:this={fileInput}
		name="file"
		type="file"
		accept=".gz,.json,application/gzip,application/json"
		onchange={(e) => chooseFile(e.currentTarget.files?.[0])}
	/>
</form>

<AlertDialog.Root open={deleting !== null} onOpenChange={(open) => !open && (deleting = null)}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
		<AlertDialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
		>
			{#if deleting}
				<AlertDialog.Title class="text-lg font-semibold">Delete backup?</AlertDialog.Title>
				<AlertDialog.Description class="mt-2 text-sm text-muted">
					The {kindLabels[deleting.kind].toLowerCase()} backup from
					<Clock class="inline size-3.5 align-[-0.15em]" />
					{dateTime(deleting.createdAt)} is deleted permanently.
				</AlertDialog.Description>
				<form
					method="post"
					action="?/delete"
					use:enhance={() => {
						deleting = null;
						return async ({ result, update }) => {
							if (result.type === 'failure') {
								toast.error(
									(result.data?.message as string | undefined) ?? 'The backup couldn’t be deleted'
								);
							} else {
								await update();
							}
						};
					}}
					class="mt-6 flex justify-end gap-2"
				>
					<input type="hidden" name="name" value={deleting.name} />
					<AlertDialog.Cancel type="button" class="btn-secondary">Cancel</AlertDialog.Cancel>
					<button class="btn-no"><Trash2 class="size-4" /> Delete backup</button>
				</form>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>

<ReplaceDialog {request} schemas={data.schemas} {busy} {error} onclose={close} />
