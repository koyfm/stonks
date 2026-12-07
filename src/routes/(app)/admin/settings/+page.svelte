<script lang="ts">
	import { DEFAULT_SETTINGS, type SettingKey, type Settings } from '#lib/config.ts';
	import { unitIcons } from '#lib/components/unit-icons.ts';
	import { fromAmount, money, toAmount } from '#lib/format.ts';
	import { settingFields, settingGroups } from '#lib/settings.ts';
	import { enhance } from '$app/forms';
	import { RotateCcw } from '@lucide/svelte';
	import { Switch } from 'bits-ui';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const keys = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

	let edits = $state<Partial<Settings>>({});

	const isMoney = (key: SettingKey) => {
		const field = settingFields[key];
		return 'unit' in field && field.unit === 'credits';
	};
	const display = (key: SettingKey, v: Settings[SettingKey]) =>
		typeof v === 'boolean' ? (v ? 'on' : 'off') : isMoney(key) ? money(v) : v;

	const edit = (key: SettingKey, v: Settings[SettingKey]) => (edits = { ...edits, [key]: v });
	const value = (key: SettingKey) => edits[key] ?? data.settings[key];
	const isUnsaved = (key: SettingKey) => value(key) !== data.settings[key];
	const unsaved = $derived(keys.filter(isUnsaved).length);
	const isDefault = $derived(keys.every((key) => value(key) === DEFAULT_SETTINGS[key]));
</script>

<form
	method="post"
	use:enhance={() =>
		async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'success') edits = {};
		}}
	class="max-w-3xl"
>
	{#key data.settings}
		<div class="space-y-6">
			{#each settingGroups as group (group.title)}
				<section class="card">
					<header class="border-b border-line px-5 py-4">
						<h2 class="card-title">{group.title}</h2>
						<p class="mt-0.5 text-sm text-muted">{group.description}</p>
					</header>
					<div class="divide-y divide-line">
						{#each group.keys as key (key)}
							{@const field = settingFields[key]}
							<label
								class={[
									'flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
									isUnsaved(key) && 'bg-accent/5'
								]}
							>
								<span>
									<span class="flex items-center gap-2">
										<span class="label">{field.label}</span>
										{#if isUnsaved(key)}
											<span
												class="rounded bg-accent/10 px-1.5 py-0.5 text-xs font-semibold text-accent"
											>
												Unsaved · was {display(key, data.settings[key])}
											</span>
										{/if}
									</span>
									<span class="mt-0.5 block text-sm text-muted">{field.hint}</span>
								</span>
								{#if !('min' in field)}
									<Switch.Root
										name={key}
										checked={value(key) as boolean}
										onCheckedChange={(checked) => edit(key, checked)}
										class="inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-line px-0.5 transition-colors data-[state=checked]:bg-accent"
									>
										<Switch.Thumb
											class="block size-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5"
										/>
									</Switch.Root>
								{:else}
									{@const Icon = unitIcons[field.unit]}
									<span class="relative w-full shrink-0 sm:w-40">
										<span
											class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint"
										>
											<Icon class="size-4 text-muted" />
										</span>
										<input
											name={key}
											type="number"
											step={isMoney(key) ? '0.01' : '1'}
											min={field.min}
											required
											value={isMoney(key) ? fromAmount(value(key) as number) : value(key)}
											oninput={(e) => {
												const n = e.currentTarget.valueAsNumber;
												edit(key, isMoney(key) ? toAmount(n) : n);
											}}
											class={[
												'input text-right tabular-nums',
												'pl-9',
												field.unit === 'hours' && 'pr-14',
												isUnsaved(key) && 'border-accent'
											]}
										/>
										{#if field.unit === 'hours'}
											<span
												class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted"
											>
												hours
											</span>
										{/if}
									</span>
								{/if}
							</label>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/key}

	<div
		class="sticky bottom-4 mt-6 flex flex-wrap items-center gap-3 card px-5 py-3 shadow-lg shadow-black/5"
	>
		<span class="text-sm">
			{#if form?.action === 'settings' && form.message}
				<span class="text-no">{form.message}</span>
			{:else if unsaved}
				<span class="font-semibold text-accent">
					{unsaved === 1 ? '1 unsaved change' : `${unsaved} unsaved changes`}
				</span>
			{:else if form?.action === 'settings'}
				<span class="text-yes">Settings saved.</span>
			{:else}
				<span class="text-muted">All changes saved</span>
			{/if}
		</span>
		<span class="ml-auto flex gap-2">
			{#if !isDefault}
				<button type="button" class="btn-ghost" onclick={() => (edits = { ...DEFAULT_SETTINGS })}>
					<RotateCcw class="size-4" /> Reset to defaults
				</button>
			{/if}
			{#if unsaved}
				<button type="button" class="btn-secondary" onclick={() => (edits = {})}>Discard</button>
			{/if}
			<button class="btn-primary" disabled={!unsaved}>Save settings</button>
		</span>
	</div>
</form>
