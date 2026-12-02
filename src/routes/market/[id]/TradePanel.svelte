<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import { Check, ChevronDown, Minus, Plus } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { Select } from 'bits-ui';
	import { MAX_PRICE, MIN_PRICE, SHARE_PAYOUT } from '#lib/config.ts';
	import { estimate, type Level } from '#lib/estimate.ts';
	import { credits } from '#lib/format.ts';
	import { outcomeLabel, outcomePrice } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';
	type Book = Record<Outcome, { asks: Level[]; bids: Level[] }>;

	let {
		book,
		chance,
		balance,
		available,
		loggedIn,
		initialOutcome,
		result
	}: {
		book: Book;
		chance: number;
		balance: number | null;
		available: Record<Outcome, number>;
		loggedIn: boolean;
		initialOutcome: Outcome;
		result: {
			message?: string;
			value?: { filled: number; credits: number; resting: number };
		} | null;
	} = $props();

	let side = $state<'buy' | 'sell'>('buy');
	let type = $state<'market' | 'limit'>('market');
	// svelte-ignore state_referenced_locally
	let outcome = $state<Outcome>(initialOutcome);
	let amount = $state<number>();
	let price = $state<number>();
	let shares = $state<number>();
	let pending = $state(false);

	const orderTypes = [
		{ value: 'market', label: 'Market' },
		{ value: 'limit', label: 'Limit' }
	];

	function quote(o: Outcome) {
		const level = side === 'buy' ? book[o].asks[0] : book[o].bids[0];
		return level?.price;
	}

	const clampPrice = (p: number) => Math.min(MAX_PRICE, Math.max(MIN_PRICE, p));
	const fallback = (o: Outcome) => clampPrice(Math.round(outcomePrice(o, chance)));

	const levels = $derived(side === 'buy' ? book[outcome].asks : book[outcome].bids);
	const est = $derived(type === 'market' ? estimate(levels, side, amount ?? 0) : null);
	const limitTotal = $derived((price ?? 0) * (shares ?? 0));

	function setOutcome(o: Outcome) {
		outcome = o;
		if (type === 'limit') price = quote(o) ?? fallback(o);
	}

	function setType(t: 'market' | 'limit') {
		type = t;
		if (t === 'limit' && price === undefined) price = quote(outcome) ?? fallback(outcome);
	}

	const max = () => {
		if (side === 'sell') {
			if (type === 'market') amount = available[outcome];
			else shares = available[outcome];
		} else if (type === 'market') amount = balance ?? 0;
		else if (price) shares = Math.floor((balance ?? 0) / price);
	};

	const bump = (value: number | undefined, n: number) => Math.max(0, (value ?? 0) + n) || undefined;
	const nudgePrice = (n: number) => (price = clampPrice((price ?? fallback(outcome)) + n));
</script>

{#snippet row(term: string, value: string, strong = false, gem = false)}
	<div class={['flex justify-between', strong ? 'text-base font-semibold' : 'text-muted']}>
		<dt>{term}</dt>
		<dd class={['flex items-center gap-1', strong && 'text-yes']}>
			{#if gem}<Gem class={strong ? 'size-4' : 'size-3.5'} />{/if}{value}
		</dd>
	</div>
{/snippet}

{#snippet steps(values: number[], current: number | undefined, set: (n: number) => void)}
	<div class="mt-2 flex flex-wrap justify-end gap-1.5">
		{#each values as n (n)}
			<button
				type="button"
				class="btn-secondary px-2.5 py-1 text-xs"
				disabled={n < 0 && !current}
				onclick={() => set(n)}
			>
				{n > 0 ? `+${n}` : `−${-n}`}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet maxButton()}
	<button type="button" class="text-xs font-semibold text-accent hover:underline" onclick={max}>
		Max
	</button>
{/snippet}

<div class="card p-4 shadow-sm">
	<div class="mb-4 flex items-end justify-between border-b border-line">
		<div class="flex gap-5">
			{#each ['buy', 'sell'] as const as s (s)}
				<button
					type="button"
					class={['tab capitalize', side === s && 'tab-active']}
					onclick={() => (side = s)}
				>
					{s}
				</button>
			{/each}
		</div>
		<Select.Root
			type="single"
			value={type}
			onValueChange={(v) => setType(v as 'market' | 'limit')}
			items={orderTypes}
		>
			<Select.Trigger
				aria-label="Order type"
				class="mb-1.5 flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold hover:bg-subtle"
			>
				{type === 'market' ? 'Market' : 'Limit'}
				<ChevronDown class="size-4 text-muted" />
			</Select.Trigger>
			<Select.Portal>
				<Select.Content
					align="end"
					sideOffset={4}
					class="z-30 w-36 rounded-xl border border-line bg-surface p-1 text-fg shadow-xl shadow-black/10"
				>
					{#each orderTypes as item (item.value)}
						<Select.Item value={item.value} label={item.label} class="menu-item justify-between">
							{item.label}
							{#if type === item.value}<Check class="size-4 text-accent" />{/if}
						</Select.Item>
					{/each}
				</Select.Content>
			</Select.Portal>
		</Select.Root>
	</div>

	<form
		method="post"
		action="?/order"
		use:enhance={() => {
			pending = true;
			return async ({ update, result: response }) => {
				await update({ reset: false });
				pending = false;
				if (response.type === 'success') amount = shares = undefined;
			};
		}}
	>
		<input type="hidden" name="side" value={side} />
		<input type="hidden" name="type" value={type} />
		<input type="hidden" name="outcome" value={outcome} />

		<div class="grid grid-cols-2 gap-2">
			{#each ['yes', 'no'] as const as o (o)}
				{@const q = quote(o)}
				<button
					type="button"
					onclick={() => setOutcome(o)}
					aria-pressed={outcome === o}
					class={[
						'btn py-3 text-base',
						outcome !== o && 'bg-subtle text-muted hover:text-fg',
						outcome === o && [o === 'yes' ? 'bg-yes' : 'bg-no', 'text-white']
					]}
				>
					{outcomeLabel(o)}
					<span class="font-medium opacity-80">{q ?? '–'}</span>
				</button>
			{/each}
		</div>

		{#if type === 'market'}
			<div class="mt-5">
				<div class="flex items-baseline justify-between">
					<label for="trade-amount" class="label">{side === 'buy' ? 'Amount' : 'Shares'}</label>
					<span class="flex items-center gap-2 text-xs text-muted">
						<span class="flex items-center gap-1">
							{#if side === 'buy'}<Gem class="size-3" /> {credits(balance ?? 0)}{:else}
								{credits(available[outcome])} available{/if}
						</span>
						{@render maxButton()}
					</span>
				</div>
				<input
					id="trade-amount"
					name="amount"
					type="number"
					min="1"
					step="1"
					required
					placeholder="0"
					bind:value={amount}
					class="mt-2 input py-3 text-right text-2xl font-semibold"
				/>
				{@render steps(
					side === 'buy' ? [-100, -10, 10, 100] : [-10, -1, 1, 10],
					amount,
					(n) => (amount = bump(amount, n))
				)}
			</div>
		{:else}
			<div class="mt-5 flex items-center justify-between gap-4">
				<label for="trade-price" class="label">Limit price</label>
				<div class="flex items-center rounded-lg border border-line">
					<button
						type="button"
						class="px-3 py-2 text-muted hover:text-fg"
						aria-label="Lower price"
						onclick={() => nudgePrice(-1)}
					>
						<Minus class="size-4" />
					</button>
					<input
						id="trade-price"
						name="price"
						type="number"
						min={MIN_PRICE}
						max={MAX_PRICE}
						step="1"
						required
						bind:value={price}
						class="w-14 [appearance:textfield] border-0 bg-transparent p-0 text-center font-semibold focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none"
					/>
					<button
						type="button"
						class="px-3 py-2 text-muted hover:text-fg"
						aria-label="Raise price"
						onclick={() => nudgePrice(1)}
					>
						<Plus class="size-4" />
					</button>
				</div>
			</div>
			<div class="mt-4">
				<div class="flex items-baseline justify-between">
					<label for="trade-shares" class="label">Shares</label>
					{@render maxButton()}
				</div>
				<input
					id="trade-shares"
					name="shares"
					type="number"
					min="1"
					step="1"
					required
					placeholder="0"
					bind:value={shares}
					class="mt-2 input py-3 text-right text-2xl font-semibold"
				/>
				{@render steps([-10, -1, 1, 10], shares, (n) => (shares = bump(shares, n)))}
			</div>
		{/if}

		<dl class="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
			{#if est}
				{#if side === 'buy'}
					{@render row('Avg. price', est.shares ? est.averagePrice.toFixed(1) : '–')}
					{@render row('Shares', credits(est.shares))}
					{@render row('To win', credits(est.shares * SHARE_PAYOUT), true, true)}
				{:else}
					{@render row('Avg. price', est.shares ? est.averagePrice.toFixed(1) : '–')}
					{@render row('You’ll receive', credits(est.credits), true, true)}
				{/if}
				{#if (amount ?? 0) > 0 && levels.length === 0}
					<p class="pt-1 text-xs text-warn">
						No one is {side === 'buy' ? 'selling' : 'buying'} right now. Place a limit order instead.
					</p>
				{/if}
			{:else}
				{@render row(side === 'buy' ? 'Total' : 'You’ll receive', credits(limitTotal), false, true)}
				{#if side === 'buy'}
					{@render row('To win', credits((shares ?? 0) * SHARE_PAYOUT), true, true)}
				{/if}
			{/if}
		</dl>

		{#if loggedIn}
			<button
				class={[
					'mt-4 btn w-full py-3 text-base text-white hover:brightness-110',
					outcome === 'yes' ? 'bg-yes' : 'bg-no'
				]}
				disabled={pending}
			>
				{pending ? 'Placing order…' : `${side === 'buy' ? 'Buy' : 'Sell'} ${outcomeLabel(outcome)}`}
			</button>
		{:else}
			<a href={resolve('/(auth)/login')} class="mt-4 btn-primary w-full py-3 text-base">
				Log in to trade
			</a>
		{/if}

		{#if result?.message}
			<p class="mt-3 notice-error text-center">{result.message}</p>
		{:else if result?.value}
			<p class="mt-3 notice-success text-center">
				{#if result.value.filled}
					Filled {credits(result.value.filled)} shares for {credits(result.value.credits)}.
				{/if}
				{#if result.value.resting}
					{credits(result.value.resting)} shares placed on the book.
				{/if}
			</p>
		{/if}
	</form>

	<p class="mt-4 text-center text-xs text-faint">
		Each winning share pays {SHARE_PAYOUT} credits.
	</p>
</div>
