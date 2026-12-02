<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { mode, toggleMode } from 'mode-watcher';

	const dark = $derived(mode.current === 'dark');
</script>

<button
	type="button"
	onclick={toggleMode}
	class="btn-ghost size-9 rounded-full p-0"
	aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
	title={dark ? 'Light mode' : 'Dark mode'}
>
	{#if dark}
		<Sun class="size-5" />
	{:else}
		<Moon class="size-5" />
	{/if}
</button>
