<script lang="ts">
	import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert } from '@lucide/svelte';
	import { mode } from 'mode-watcher';
	import { Toaster } from 'svelte-sonner';
</script>

<Toaster
	theme={mode.current}
	position="bottom-right"
	closeButton
	style="--normal-bg: var(--color-surface); --normal-text: var(--color-fg); --normal-border: var(--color-line); --border-radius: 0.75rem;"
	toastOptions={{
		classes: { toast: 'font-sans text-sm', icon: 'group-data-[type=error]:text-no' }
	}}
>
	{#snippet loadingIcon()}
		<LoaderCircle class="size-4 animate-spin" />
	{/snippet}
	{#snippet successIcon()}
		<CircleCheck class="size-4 text-yes" />
	{/snippet}
	{#snippet errorIcon()}
		<OctagonX class="size-4 text-no" />
	{/snippet}
	{#snippet infoIcon()}
		<Info class="size-4" />
	{/snippet}
	{#snippet warningIcon()}
		<TriangleAlert class="size-4 text-warn" />
	{/snippet}
</Toaster>
