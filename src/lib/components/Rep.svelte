<script lang="ts">
	let { class: className = 'size-4' }: { class?: string } = $props();
	const id = $props.id();
</script>

<svg
	viewBox="0 0 24 24"
	class={['inline-block shrink-0 align-[-0.15em]', className]}
	aria-hidden="true"
>
	<defs>
		<linearGradient id="{id}-shield" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#fde68a" />
			<stop offset="1" stop-color="#d97706" />
		</linearGradient>
	</defs>
	<path
		d="M12 1.8 20 4.8v6.4c0 5-3.4 9.1-8 11-4.6-1.9-8-6-8-11V4.8Z"
		fill="url(#{id}-shield)"
		stroke="#b45309"
		stroke-width="0.9"
		stroke-linejoin="round"
	/>
	<path d="M12 4.2 18 6.5v4.7c0 3.8-2.5 7-6 8.6Z" fill="#fff" fill-opacity="0.25" />
	<path
		d="m12 7.2 1.45 2.95 3.25.47-2.35 2.3.55 3.24L12 14.63l-2.9 1.53.55-3.24-2.35-2.3 3.25-.47Z"
		fill="#fffbeb"
		stroke="#b45309"
		stroke-width="0.6"
		stroke-linejoin="round"
	/>
</svg>
