<script lang="ts">
	import { Check, UsersRound } from '@lucide/svelte';
	import { page } from '$app/state';
	import { DropdownMenu } from 'bits-ui';

	let { users, current }: { users: { name: string; email: string }[]; current: string | null } =
		$props();
</script>

<form id="switch-user" method="post" action="/switch-user" hidden>
	<input type="hidden" name="redirectTo" value={page.url.pathname + page.url.search} />
</form>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		aria-label="Switch user"
		title="Switch user (dev only)"
		class="btn-ghost size-9 rounded-full border border-dashed border-warn p-0 text-warn"
	>
		<UsersRound class="size-5" />
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content
			align="end"
			sideOffset={8}
			class="z-30 w-56 rounded-xl border border-line bg-surface p-1.5 text-fg shadow-xl shadow-black/10"
		>
			<div class="px-3 pt-1.5 pb-2 text-xs font-medium text-muted">Switch user (dev only)</div>
			{#each users as u (u.email)}
				<DropdownMenu.Item class="menu-item justify-between">
					{#snippet child({ props })}
						<button form="switch-user" name="email" value={u.email} {...props}>
							{u.name}
							{#if u.name === current}<Check class="size-4 text-accent" />{/if}
						</button>
					{/snippet}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
