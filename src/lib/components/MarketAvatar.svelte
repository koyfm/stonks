<script lang="ts">
	let {
		market,
		size = 'sm'
	}: { market: { id: string; question: string; hasImage: boolean }; size?: 'sm' | 'lg' } = $props();

	const palette = [
		'from-blue-500 to-cyan-400',
		'from-fuchsia-500 to-pink-400',
		'from-amber-500 to-yellow-300',
		'from-emerald-500 to-lime-400',
		'from-violet-600 to-indigo-400',
		'from-rose-500 to-orange-400'
	];
	const filler = new Set('will the a an is it there does do can are who what how'.split(' '));
	const initial = $derived(
		(market.question.split(/\s+/).find((w) => !filler.has(w.toLowerCase())) ?? market.question)
			.slice(0, 1)
			.toUpperCase()
	);
	const hash = $derived([...market.question].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
	const box = $derived(size === 'sm' ? 'size-10' : 'size-16');
</script>

{#if market.hasImage}
	<img
		src="/market/{market.id}/image"
		alt=""
		class={['shrink-0 rounded-lg object-cover', box]}
		loading="lazy"
	/>
{:else}
	<div
		class={[
			'flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-bold text-white',
			palette[Math.abs(hash) % palette.length],
			box,
			size === 'sm' ? 'text-lg' : 'text-3xl'
		]}
	>
		{initial}
	</div>
{/if}
