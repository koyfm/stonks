<script lang="ts">
	import { accessLabels, type Access } from '#lib/access.ts';
	import Rep from './Rep.svelte';
	import { CircleCheck, CircleUser, LogOut, Scale, Shield, SquarePlus } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { DropdownMenu } from 'bits-ui';

	let {
		name,
		reputation,
		access,
		showApprovals
	}: { name: string; reputation: number; access: Access; showApprovals: boolean } = $props();

	const labels = $derived(accessLabels(access));

	let logout = $state<HTMLFormElement>();
</script>

<form method="post" action="/logout" bind:this={logout} hidden></form>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		aria-label="Account menu"
		title={name}
		class="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-accent to-fuchsia-500 text-sm font-semibold text-white"
	>
		{name.slice(0, 1).toUpperCase()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content
			align="end"
			sideOffset={8}
			class="z-30 w-60 rounded-xl border border-line bg-surface p-1.5 text-fg shadow-xl shadow-black/10"
		>
			<div class="border-b border-line px-3 pt-2 pb-3">
				<div class="font-semibold">{name}</div>
				<div class="mt-0.5 text-xs text-muted">
					Reputation {reputation}
					<Rep class="size-3.5" />
					{#if labels.length}
						· {labels.join(', ')}
					{/if}
				</div>
			</div>
			<div class="pt-1.5">
				<DropdownMenu.Item class="menu-item">
					{#snippet child({ props })}
						<a href={resolve('/(app)/profile')} {...props}>
							<CircleUser class="size-4" /> Profile
						</a>
					{/snippet}
				</DropdownMenu.Item>
				<DropdownMenu.Item class="menu-item md:hidden">
					{#snippet child({ props })}
						<a href={resolve('/(app)/create')} {...props}>
							<SquarePlus class="size-4" /> Create market
						</a>
					{/snippet}
				</DropdownMenu.Item>
				{#if access.canApprove && showApprovals}
					<DropdownMenu.Item class="menu-item md:hidden">
						{#snippet child({ props })}
							<a href={resolve('/(app)/approvals')} {...props}>
								<CircleCheck class="size-4" /> Approvals
							</a>
						{/snippet}
					</DropdownMenu.Item>
				{/if}
				{#if access.isResolver}
					<DropdownMenu.Item class="menu-item md:hidden">
						{#snippet child({ props })}
							<a href={resolve('/(app)/disputes')} {...props}><Scale class="size-4" /> Disputes</a>
						{/snippet}
					</DropdownMenu.Item>
				{/if}
				{#if access.isAdmin}
					<DropdownMenu.Item class="menu-item md:hidden">
						{#snippet child({ props })}
							<a href={resolve('/(app)/admin')} {...props}><Shield class="size-4" /> Admin</a>
						{/snippet}
					</DropdownMenu.Item>
				{/if}
				<DropdownMenu.Item class="menu-item text-no" onSelect={() => logout?.requestSubmit()}>
					<LogOut class="size-4" /> Log out
				</DropdownMenu.Item>
			</div>
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
