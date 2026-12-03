<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const tabs = [
		{
			label: 'Users',
			href: resolve('/(app)/admin'),
			routes: ['/(app)/admin', '/(app)/admin/users/[id]']
		},
		{
			label: 'Settings',
			href: resolve('/(app)/admin/settings'),
			routes: ['/(app)/admin/settings']
		},
		{ label: 'Audit log', href: resolve('/(app)/admin/audit'), routes: ['/(app)/admin/audit'] },
		{ label: 'Data', href: resolve('/(app)/admin/data'), routes: ['/(app)/admin/data'] }
	];
</script>

<h1 class="text-2xl font-bold">Admin</h1>

<nav class="mt-4 flex gap-6 border-b border-line">
	{#each tabs as tab (tab.href)}
		<a href={tab.href} class={['tab', tab.routes.includes(page.route.id ?? '') && 'tab-active']}>
			{tab.label}
		</a>
	{/each}
</nav>

<div class="mt-6">
	{@render children()}
</div>
