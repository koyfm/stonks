<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import { Check, ChevronDown, Minus, Plus } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { Select } from 'bits-ui';
	import { MAX_PRICE, MIN_PRICE, SHARE_PAYOUT } from '#lib/config.ts';
	import { affordable, estimate, type Level } from '#lib/estimate.ts';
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
	const wanted = $derived(shares ?? 0);
	const est = $derived(type === 'market' ? estimate(levels, wanted) : null);
	const filled = $derived(est ? est.shares : wanted);
	const total = $derived(est ? est.credits : (price ?? 0) * wanted);
	const perShare = $derived(est ? est.averagePrice : (price ?? 0));
	const payout = $derived(filled * SHARE_PAYOUT);
	const other = $derived<Outcome>(outcome === 'yes' ? 'no' : 'yes');

	const problem = $derived.by(() => {
		if (wanted <= 0) return null;
		if (side === 'sell' && wanted > available[outcome])
			return {
				block: true,
				text: `You only have ${credits(available[outcome])} ${outcomeLabel(outcome)} shares.`
			};
		if (side === 'buy' && balance !== null && total > balance)
			return { block: true, text: `Not enough credits. You have ${credits(balance)}.` };
		if (est && levels.length === 0)
			return {
				block: true,
				text: `No one is ${side === 'buy' ? 'selling' : 'buying'} right now. Use a limit order instead.`
			};
		if (est && est.shares < wanted)
			return {
				block: false,
				text: `Only ${credits(est.shares)} shares are available right now, so only those will be ${side === 'buy' ? 'bought' : 'sold'}.`
			};
		return null;
	});

	function setOutcome(o: Outcome) {
		outcome = o;
		if (type === 'limit') price = quote(o) ?? fallback(o);
	}

	function setType(t: 'market' | 'limit') {
		type = t;
		if (t === 'limit' && price === undefined) price = quote(outcome) ?? fallback(outcome);
	}

	const max = () => {
		if (side === 'sell') shares = available[outcome];
		else if (type === 'market') shares = affordable(levels, balance ?? 0);
		else if (price) shares = Math.floor((balance ?? 0) / price);
		shares ||= undefined;
	};

	const bump = (value: number | undefined, n: number) => Math.max(0, (value ?? 0) + n) || undefined;
	const nudgePrice = (n: number) => (price = clampPrice((price ?? fallback(outcome)) + n));
</script>

{#snippet row(term: string, value: string, strong = false, gem = false)}
	<div class={['flex justify-between', strong ? 'text-base font-semibold' : 'text-muted']}>
		<dt>{term}</dt>
		<dd class="flex items-center gap-1">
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
				if (response.type === 'success') shares = undefined;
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

		{#if type === 'limit'}
			<div class="mt-5 flex items-center justify-between gap-4">
				<div>
					<label for="trade-price" class="label">Price per share</label>
					<p class="text-xs text-muted">
						{side === 'buy' ? 'The most you’ll pay' : 'The least you’ll accept'}
					</p>
				</div>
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
		{/if}

		<div class="mt-5">
			<div class="flex items-baseline justify-between">
				<label for="trade-shares" class="label">Shares</label>
				<span class="flex items-center gap-2 text-xs text-muted">
					{#if side === 'buy'}
						<span class="flex items-center gap-1">
							Balance <Gem class="size-3" />{credits(balance ?? 0)}
						</span>
					{:else}
						<span>You own {credits(available[outcome])}</span>
					{/if}
					{@render maxButton()}
				</span>
			</div>
			<input
				id="trade-shares"
				name="shares"
				type="number"
				inputmode="numeric"
				min="1"
				step="1"
				required
				placeholder="0"
				aria-invalid={problem?.block || undefined}
				aria-describedby="trade-summary"
				bind:value={shares}
				class="mt-2 input py-3 text-right text-2xl font-semibold"
			/>
			{@render steps([-10, -1, 1, 10], shares, (n) => (shares = bump(shares, n)))}
		</div>

		<div id="trade-summary" aria-live="polite" class="mt-4 border-t border-line pt-4 text-sm">
			{#if wanted <= 0}
				<p class="text-muted">
					Enter how many {outcomeLabel(outcome)} shares you want to {side}.
				</p>
			{:else}
				<dl class="space-y-1.5">
					{@render row(
						type === 'market' ? 'Avg. price per share' : 'Price per share',
						filled
							? `${type === 'market' ? '~' : ''}${perShare.toFixed(type === 'market' ? 1 : 0)}`
							: '–',
						false,
						true
					)}
					{#if side === 'buy'}
						{@render row('You pay', credits(total), true, true)}
					{:else}
						{@render row(
							type === 'market' ? 'You get' : 'You get once sold',
							credits(total),
							true,
							true
						)}
					{/if}
				</dl>

				{#if side === 'buy' && filled > 0}
					<div class="mt-3 rounded-lg bg-yes/10 p-3">
						<div class="flex items-center justify-between font-semibold">
							<span>If {outcomeLabel(outcome)} wins, you get</span>
							<span class="flex items-center gap-1 text-base text-yes">
								<Gem class="size-4" />{credits(payout)}
							</span>
						</div>
						<p class="mt-1 text-xs text-muted">
							Your {credits(total)} back + {credits(payout - total)} profit. If {outcomeLabel(
								other
							)} wins, you get nothing.
						</p>
					</div>
				{/if}

				{#if type === 'limit'}
					<p class="mt-3 text-xs text-muted">
						{side === 'buy'
							? 'Your credits are set aside now. The order waits until someone sells at this price or lower, and you can cancel it any time.'
							: 'Your shares are set aside now. The order waits until someone buys at this price or higher, and you can cancel it any time.'}
					</p>
				{/if}

				{#if problem}
					<p class={['mt-3 text-xs', problem.block ? 'text-no' : 'text-warn']}>{problem.text}</p>
				{/if}
			{/if}
		</div>

		{#if loggedIn}
			<button
				class={[
					'mt-4 btn w-full py-3 text-base text-white hover:brightness-110 disabled:opacity-50',
					outcome === 'yes' ? 'bg-yes' : 'bg-no'
				]}
				disabled={pending || wanted <= 0 || problem?.block}
			>
				{#if pending}
					Placing order…
				{:else}
					{side === 'buy' ? 'Buy' : 'Sell'}
					{wanted > 0 ? credits(wanted) : ''}
					{outcomeLabel(outcome)}
				{/if}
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
		Each share pays {SHARE_PAYOUT} credits if its outcome wins and nothing if it loses.
	</p>
</div>
