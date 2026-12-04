<script lang="ts">
	import { accessFields, type Access } from '#lib/access.ts';
	import AuditDetails from '#lib/components/AuditDetails.svelte';
	import Gem from '#lib/components/Gem.svelte';
	import Rep from '#lib/components/Rep.svelte';
	import { credits, date, dateTime, signed, trend } from '#lib/format.ts';
	import { ledgerReasons } from '#lib/ledger.ts';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { ArrowLeft, Ban, Clock, Trash2 } from '@lucide/svelte';
	import { AlertDialog } from 'bits-ui';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const t = $derived(data.target);
	const message = (action: string) => (form?.action === action ? form.message : undefined);
	let confirmDelete = $state(false);

	const accessKeys = Object.keys(accessFields) as (keyof Access)[];
	let isAdmin = $derived(data.target.isAdmin);
</script>

{#snippet error(action: string)}
	{#if message(action)}
		<p class="mt-3 notice-error">{message(action)}</p>
	{/if}
{/snippet}

<a href={resolve('/(app)/admin')} class="-ml-3 btn-ghost">
	<ArrowLeft class="size-4" /> All users
</a>

<header class="mt-2">
	<h2 class="flex items-center gap-2 text-xl font-bold">
		{t.name}
		{#if t.banned}
			<span class="rounded bg-no/10 px-1.5 py-0.5 text-xs font-semibold text-no">Banned</span>
		{/if}
	</h2>
	<p class="text-sm text-muted">
		{t.email} · joined {date(t.createdAt)} ·
		<Gem class="size-3.5" />
		{credits(t.balance)} ·
		<Rep class="size-3.5" />
		{t.reputation}
	</p>
	{#if t.banned && t.banReason}
		<p class="mt-1 text-sm text-no">Reason: {t.banReason}</p>
	{/if}
</header>

<div class="mt-6 grid gap-4 md:grid-cols-3">
	<form
		method="post"
		action="?/access"
		use:enhance={() =>
			({ update }) =>
				update({ reset: false })}
		class="card p-4"
	>
		<h3 class="card-title">Access</h3>
		{#key t}
			<div class="mt-3 space-y-2">
				{#each accessKeys as key (key)}
					{@const field = accessFields[key]}
					{@const impliedByAdmin = key !== 'isAdmin' && isAdmin}
					<label class="flex items-start gap-2 text-sm">
						<input
							type="checkbox"
							name={key}
							checked={t[key]}
							disabled={data.isSelf || impliedByAdmin}
							onchange={key === 'isAdmin' ? (e) => (isAdmin = e.currentTarget.checked) : undefined}
							class="mt-0.5 rounded accent-accent"
						/>
						<span>
							<span class="font-medium">{field.label}</span>
							<span class="block text-xs text-muted">{field.hint}</span>
						</span>
					</label>
				{/each}
			</div>
		{/key}
		<button class="mt-3 btn-secondary" disabled={data.isSelf}>Save</button>
		{@render error('access')}
	</form>

	<form method="post" action="?/credits" use:enhance class="card p-4">
		<h3 class="card-title">Adjust credits</h3>
		<p class="mt-1 text-xs text-muted">Use a negative amount to remove credits.</p>
		<div class="mt-3 flex gap-2">
			<input name="amount" type="number" step="1" required aria-label="Amount" class="input" />
			<button class="btn-secondary">Apply</button>
		</div>
		{@render error('credits')}
	</form>

	<form method="post" action="?/reputation" use:enhance class="card p-4">
		<h3 class="card-title">Reputation</h3>
		<p class="mt-1 text-xs text-muted">Set the reputation to a new value.</p>
		<div class="mt-3 flex gap-2">
			<input
				name="reputation"
				type="number"
				step="1"
				required
				aria-label="Reputation"
				value={t.reputation}
				class="input"
			/>
			<button class="btn-secondary">Save</button>
		</div>
		{@render error('reputation')}
	</form>
</div>

{#if !data.isSelf}
	<div class="mt-4 grid gap-4 md:grid-cols-2">
		<section class="card p-4">
			<h3 class="card-title">{t.banned ? 'Unban' : 'Ban'}</h3>
			{#if t.banned}
				<p class="mt-1 text-xs text-muted">Let this user sign in again.</p>
				<form method="post" action="?/unban" use:enhance class="mt-3">
					<button class="btn-secondary">Unban</button>
				</form>
			{:else}
				<p class="mt-1 text-xs text-muted">
					Signs the user out, blocks sign-in and cancels their open orders. Positions and history
					stay.
				</p>
				<form method="post" action="?/ban" use:enhance class="mt-3 flex gap-2">
					<input name="reason" maxlength="200" placeholder="Reason (optional)" class="input" />
					<button class="btn-no"><Ban class="size-4" /> Ban</button>
				</form>
			{/if}
			{@render error('ban')}
		</section>

		<section class="card p-4">
			<h3 class="card-title">Delete account</h3>
			{#if data.deletionBlocker}
				<p class="mt-1 text-xs text-muted">
					This account can’t be deleted because {data.deletionBlocker}.
				</p>
			{:else}
				<p class="mt-1 text-xs text-muted">Permanently removes the account and its credits.</p>
				<button class="mt-3 btn-no" onclick={() => (confirmDelete = true)}>
					<Trash2 class="size-4" /> Delete
				</button>
			{/if}
			{@render error('delete')}
		</section>
	</div>
{/if}

<div class="mt-6 grid gap-4 lg:grid-cols-2">
	<section class="card p-4">
		<h3 class="card-title">Admin changes</h3>
		<ul class="mt-2 divide-y divide-line text-sm">
			{#each data.audit as entry (entry.id)}
				<li class="py-2">
					<AuditDetails details={entry.details} />
					<div class="text-xs text-muted">
						{entry.actor?.name ?? 'Deleted user'} ·
						<Clock class="inline size-3 align-[-0.1em]" />
						{dateTime(entry.createdAt)}
					</div>
				</li>
			{:else}
				<li class="py-6 text-center text-muted">No admin changes yet.</li>
			{/each}
		</ul>
	</section>

	<section class="card p-4">
		<h3 class="card-title">Recent credits</h3>
		<ul class="mt-2 divide-y divide-line text-sm">
			{#each data.ledger as entry (entry.id)}
				<li class="flex justify-between gap-4 py-2">
					<span>
						{ledgerReasons[entry.kind]}
						<span class="block text-xs text-muted">
							<Clock class="inline size-3 align-[-0.1em]" />
							{dateTime(entry.createdAt)}
						</span>
					</span>
					<span class={['font-semibold whitespace-nowrap', trend(entry.amount)]}>
						<Gem class="size-3.5" />
						{signed(entry.amount)}
					</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<AlertDialog.Root bind:open={confirmDelete}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
		<AlertDialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
		>
			<AlertDialog.Title class="text-lg font-semibold">Delete {t.name}?</AlertDialog.Title>
			<AlertDialog.Description class="mt-2 text-sm text-muted">
				This permanently removes the account. It can’t be undone.
			</AlertDialog.Description>
			<form method="post" action="?/delete" use:enhance class="mt-6 flex justify-end gap-2">
				<AlertDialog.Cancel type="button" class="btn-secondary">Keep</AlertDialog.Cancel>
				<button class="btn-no" onclick={() => (confirmDelete = false)}>Delete account</button>
			</form>
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
