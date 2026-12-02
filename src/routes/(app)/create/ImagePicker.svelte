<script lang="ts">
	import { ImagePlus, X } from '@lucide/svelte';

	const SIZE = 256;

	let input = $state<HTMLInputElement>();
	let preview = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function squareWebp(file: File) {
		const bitmap = await createImageBitmap(file);
		const side = Math.min(bitmap.width, bitmap.height);
		const size = Math.min(SIZE, side);
		const x = (bitmap.width - side) / 2;
		const y = (bitmap.height - side) / 2;
		const canvas = new OffscreenCanvas(size, size);
		canvas.getContext('2d')!.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
		const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
		return new File([blob], 'image.webp', { type: 'image/webp' });
	}

	function showPreview(file: File | null) {
		if (preview) URL.revokeObjectURL(preview);
		preview = file && URL.createObjectURL(file);
	}

	async function pick() {
		const file = input!.files?.[0];
		error = null;
		if (!file) return clear();
		try {
			const small = await squareWebp(file);
			const transfer = new DataTransfer();
			transfer.items.add(small);
			input!.files = transfer.files;
			showPreview(small);
		} catch {
			error = 'That file could not be read as a picture';
			clear();
		}
	}

	function clear() {
		input!.value = '';
		showPreview(null);
	}
</script>

<div class="flex items-center gap-4">
	<label
		class="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-subtle text-muted hover:border-accent hover:text-accent"
		title="Add a picture"
	>
		{#if preview}
			<img src={preview} alt="" class="size-full object-cover" />
		{:else}
			<ImagePlus class="size-6" />
		{/if}
		<input
			bind:this={input}
			type="file"
			name="image"
			accept="image/png,image/jpeg,image/webp,image/gif"
			aria-label="Picture"
			class="sr-only"
			onchange={pick}
		/>
	</label>
	<div class="text-sm">
		<div class="font-medium">Picture <span class="font-normal text-muted">(optional)</span></div>
		<div class="text-muted">
			{#if preview}
				<button type="button" class="inline-flex items-center gap-1 hover:text-no" onclick={clear}>
					<X class="size-3.5" /> Remove
				</button>
			{:else}
				Shown next to the question. It's cropped to a square.
			{/if}
		</div>
		{#if error}<div class="text-no">{error}</div>{/if}
	</div>
</div>
