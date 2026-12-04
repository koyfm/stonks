<script lang="ts">
	import { accessFields, accessLabels, type Access } from '#lib/access.ts';
	import Gem from '#lib/components/Gem.svelte';
	import Rep from '#lib/components/Rep.svelte';
	import { credits, date } from '#lib/format.ts';
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Ban, ChevronRight, Search, Undo2 } from '@lucide/svelte';
	import { AlertDialog } from 'bits-ui';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const accessStyles: Record<string, string> = {
		Admin: 'bg-accent/10 text-accent',
		Resolver: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
		Approver: 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
	};

	const accessKeys = Object.keys(accessFields) as (keyof Access)[];

	const userPage = (id: string) => resolve('/(app)/admin/users/[id]', { id });

	const stayHere: SubmitFunction = () => {
		banning = null;
		return async ({ result }) => {
			if (result.type === 'failure') await applyAction(result);
			else await invalidateAll();
		};
	};

	let banning = $state<{ id: string; name: string } | null>(null);
	const error = $derived((page.form as { message?: string } | null)?.message);
</script>

<div class="flex flex-wrap items-center justify-between gap-3">
	<form method="get" class="flex w-full max-w-lg gap-2" data-sveltekit-keepfocus>
		<span class="relative flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint"
			/>
			<input
				name="q"
				type="search"
				placeholder="Search by name or email"
				aria-label="Search users"
				value={data.q}
				class="input pl-9"
			/>
		</span>
		<select
			name="access"
			aria-label="Filter by access"
			class="input w-auto"
			onchange={(e) => e.currentTarget.form?.requestSubmit()}
		>
			<option value="" selected={!data.access}>All users</option>
			{#each accessKeys as key (key)}
				<option value={key} selected={data.access === key}>{accessFields[key].label}s</option>
			{/each}
		</select>
	</form>
	<p class="text-sm text-muted">
		{data.users.length === 1 ? '1 user' : `${data.users.length} users`} · select a user for details
	</p>
</div>

{#if error}
	<p class="mt-4 notice-error">{error}</p>
{/if}

<div class="mt-4 card">
	<div
		class="hidden grid-cols-[1fr_6rem_7rem_6rem_7rem_7.5rem] gap-4 border-b border-line px-4 py-3 text-sm font-medium text-muted md:grid"
	>
		<span>User</span>
		<span>Access</span>
		<span class="text-right">Credits</span>
		<span class="text-right">Reputation</span>
		<span class="text-right">Joined</span>
		<span></span>
	</div>
	<ul class="divide-y divide-line">
		{#each data.users as u (u.id)}
			{@const isSelf = u.id === data.account?.id}
			<li
				class="group relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-sm transition-colors last:rounded-b-xl hover:bg-subtle md:grid-cols-[1fr_6rem_7rem_6rem_7rem_7.5rem]"
			>
				<div class="flex min-w-0 items-center gap-3">
					<span
						class={[
							'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white',
							u.banned ? 'bg-faint' : 'bg-gradient-to-br from-accent to-fuchsia-500'
						]}
					>
						{u.name.slice(0, 1).toUpperCase()}
					</span>
					<div class="min-w-0">
						<a
							href={userPage(u.id)}
							class="font-semibold group-hover:underline after:absolute after:inset-0"
						>
							{u.name}
						</a>
						{#if isSelf}
							<span class="text-xs text-muted">(you)</span>
						{/if}
						{#if u.banned}
							<span class="ml-1 rounded bg-no/10 px-1.5 py-0.5 text-xs font-semibold text-no">
								Banned
							</span>
						{/if}
						<div class="truncate text-xs text-muted">{u.email}</div>
					</div>
				</div>
				<span class="hidden flex-wrap gap-1 md:flex">
					{#each accessLabels(u) as label (label)}
						<span class={['rounded px-1.5 py-0.5 text-xs font-semibold', accessStyles[label]]}>
							{label}
						</span>
					{/each}
				</span>
				<span class="hidden text-right whitespace-nowrap tabular-nums md:block">
					<Gem class="size-3.5" />
					{credits(u.balance)}
				</span>
				<span class="hidden text-right whitespace-nowrap tabular-nums md:block">
					<Rep class="size-3.5" />
					{u.reputation}
				</span>
				<span class="hidden text-right whitespace-nowrap text-muted md:block">
					{date(u.createdAt)}
				</span>
				<div class="relative z-10 flex items-center justify-end gap-1">
					{#if !isSelf && u.banned}
						<form method="post" action="{userPage(u.id)}?/unban" use:enhance={stayHere}>
							<button
								class="btn border border-line bg-surface px-2.5 py-1 text-xs hover:border-accent hover:text-accent"
							>
								<Undo2 class="size-3.5" /> Unban
							</button>
						</form>
					{:else if !isSelf}
						<button
							class="btn border border-line bg-surface px-2.5 py-1 text-xs hover:border-no hover:bg-no/10 hover:text-no"
							onclick={() => (banning = { id: u.id, name: u.name })}
						>
							<Ban class="size-3.5" /> Ban
						</button>
					{/if}
					<ChevronRight class="pointer-events-none size-4 text-faint" />
				</div>
			</li>
		{:else}
			<li class="py-12 text-center text-muted">No users found.</li>
		{/each}
	</ul>
</div>

<AlertDialog.Root open={banning !== null} onOpenChange={(open) => !open && (banning = null)}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
		<AlertDialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
		>
			{#if banning}
				<AlertDialog.Title class="text-lg font-semibold">Ban {banning.name}?</AlertDialog.Title>
				<AlertDialog.Description class="mt-2 text-sm text-muted">
					They’re signed out, can’t sign in and their open orders are cancelled. Positions and
					history stay. You can unban them later.
				</AlertDialog.Description>
				<form
					method="post"
					action="{userPage(banning.id)}?/ban"
					use:enhance={stayHere}
					class="mt-4"
				>
					<input name="reason" maxlength="200" placeholder="Reason (optional)" class="input" />
					<div class="mt-6 flex justify-end gap-2">
						<AlertDialog.Cancel type="button" class="btn-secondary">Keep</AlertDialog.Cancel>
						<button class="btn-no"><Ban class="size-4" /> Ban user</button>
					</div>
				</form>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
