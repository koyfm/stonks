<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	import ImagePicker from './ImagePicker.svelte';

	let { form }: PageProps = $props();

	const pad = (n: number) => String(n).padStart(2, '0');
	const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));

	const presets = [
		{ label: 'Tomorrow', days: 1 },
		{ label: '1 week', days: 7 },
		{ label: '1 month', days: 30 },
		{ label: '3 months', days: 91 },
		{ label: '1 year', days: 365 }
	];

	let day = $state(inDays(7));
	let time = $state('23:59');
	const closesAt = $derived(day && time ? new Date(`${day}T${time}`).toISOString() : '');

	const openPicker = (e: Event) => (e.currentTarget as HTMLInputElement).showPicker?.();
</script>

<div class="mx-auto max-w-2xl">
	<h1 class="text-2xl font-bold">Create a market</h1>
	<p class="mt-1 text-sm text-muted">
		Ask a yes/no question. Trading stops at the closing time, then anyone can propose the outcome.
	</p>

	<form method="post" enctype="multipart/form-data" use:enhance class="mt-6 space-y-5 card p-6">
		<ImagePicker />

		<label class="block">
			<span class="label">Question</span>
			<input
				name="question"
				required
				minlength="5"
				maxlength="200"
				placeholder="Will it snow before the end of the year?"
				defaultValue={form?.values.question ?? ''}
				class="mt-1 input"
			/>
		</label>

		<label class="block">
			<span class="label">Rules</span>
			<textarea
				name="rules"
				required
				rows="5"
				placeholder="This market resolves to Yes if… It resolves to No if… The resolution source is…"
				class="mt-1 input">{form?.values.rules ?? ''}</textarea
			>
		</label>

		<fieldset>
			<legend class="label">Trading closes</legend>
			<div class="mt-1 grid grid-cols-[1fr_auto] gap-2">
				<input
					type="date"
					aria-label="Closing date"
					required
					min={inDays(0)}
					bind:value={day}
					onclick={openPicker}
					onchange={(e) => e.currentTarget.blur()}
					class="input cursor-pointer"
				/>
				<input
					type="time"
					aria-label="Closing time"
					required
					bind:value={time}
					class="input w-36"
				/>
			</div>
			<div class="mt-2 flex flex-wrap gap-1.5">
				{#each presets as p (p.days)}
					<button
						type="button"
						class={[
							'btn-secondary px-3 py-1 text-xs',
							day === inDays(p.days) && 'border-accent text-accent'
						]}
						onclick={() => (day = inDays(p.days))}
					>
						{p.label}
					</button>
				{/each}
			</div>
			<input type="hidden" name="closesAt" value={closesAt} />
		</fieldset>

		{#if form?.message}
			<p class="notice-error">{form.message}</p>
		{/if}

		<button class="btn-primary w-full py-2.5">Create market</button>
	</form>
</div>
