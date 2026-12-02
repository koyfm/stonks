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
		<radialGradient id="{id}-glow" cx="0.5" cy="0.5" r="0.5">
			<stop offset="0" stop-color="#fff" />
			<stop offset="1" stop-color="#fff" stop-opacity="0" />
		</radialGradient>
		<linearGradient id="{id}-rim" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#fef3c7" />
			<stop offset="1" stop-color="#78350f" />
		</linearGradient>
	</defs>
	<g stroke-linejoin="round">
		<path d="M12 12 8.6 8.6 12 1Z" fill="#fffbeb" />
		<path d="M12 12 12 1l3.4 7.6Z" fill="#fde68a" />
		<path d="M12 12 15.4 8.6 23 12Z" fill="#fbbf24" />
		<path d="M12 12 23 12l-7.6 3.4Z" fill="#d97706" />
		<path d="M12 12 15.4 15.4 12 23Z" fill="#92400e" />
		<path d="M12 12 12 23l-3.4-7.6Z" fill="#b45309" />
		<path d="M12 12 8.6 15.4 1 12Z" fill="#f59e0b" />
		<path d="M12 12 1 12l7.6-3.4Z" fill="#fef3c7" />
		<path
			d="M12 1 15.4 8.6 23 12l-7.6 3.4L12 23l-3.4-7.6L1 12l7.6-3.4Z"
			fill="none"
			stroke="url(#{id}-rim)"
			stroke-width="1.1"
		/>
	</g>
	<path d="M12 8.2 13.2 10.8 15.8 12l-2.6 1.2L12 15.8l-1.2-2.6L8.2 12l2.6-1.2Z" fill="#fffdf5" />
	<circle cx="11.4" cy="11.4" r="2.6" fill="url(#{id}-glow)" opacity="0.8" />
</svg>
