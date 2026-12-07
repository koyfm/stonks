<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import MarketAvatar from '#lib/components/MarketAvatar.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import { affordable, buyCost, priceOf, sellValue, type Pool } from '#lib/amm.ts';
	import { SHARE_PAYOUT } from '#lib/config.ts';
	import { credits, percent } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let {
		pool,
		market,
		balance,
		available,
		loggedIn,
		initialOutcome,
		height = $bindable(0)
	}: {
		pool: Pool;
		market: { id: string; question: string; hasImage: boolean };
		balance: number | null;
		available: Record<Outcome, number>;
		loggedIn: boolean;
		initialOutcome: Outcome;
		height?: number;
	} = $props();

	let side = $state<'buy' | 'sell'>('buy');
	// svelte-ignore state_referenced_locally
	let outcome = $state<Outcome>(initialOutcome);
	let amount = $state<number>();
	let shares = $state<number>();
	let pending = $state(false);

	const owned = $derived(available[outcome]);
	const typed = $derived((side === 'buy' ? amount : shares) ?? 0);
	const input = $derived(typed);
	const sizeFor = (text: string) =>
		text.length > 14
			? 'text-xl'
			: text.length > 11
				? 'text-2xl'
				: text.length > 8
					? 'text-3xl'
					: 'text-4xl';
	const typedText = $derived(String(typed || ''));
	const inputSize = $derived(sizeFor(typedText));
	const traded = $derived(
		side === 'buy' ? (input > 0 ? affordable(pool, outcome, input) : 0) : Math.min(input, owned)
	);
	const total = $derived(
		traded <= 0
			? 0
			: side === 'buy'
				? buyCost(pool, outcome, traded)
				: sellValue(pool, outcome, traded)
	);
	const headline = $derived(side === 'buy' ? traded * SHARE_PAYOUT : total);

	const problem = $derived.by(() => {
		if (input <= 0) return null;
		if (side === 'sell')
			return input > owned
				? `You only have ${credits(owned)} ${outcomeLabel(outcome)} shares.`
				: null;
		if (balance !== null && input > balance)
			return `Not enough credits. You have ${credits(balance)}.`;
		if (traded === 0) return 'That is not enough to buy a single share.';
		return null;
	});

	const addAmount = (n: number) => (amount = (amount ?? 0) + n);
	const sellPart = (part: number) => (shares = Math.floor(owned * part) || undefined);
</script>

<div bind:offsetHeight={height} class="card p-5 shadow-sm">
	<div class="flex items-center gap-3">
		<MarketAvatar {market} />
		<div class="min-w-0">
			<div class="truncate text-sm text-muted">{market.question}</div>
			<div class={['font-semibold', outcome === 'yes' ? 'text-yes' : 'text-no']}>
				{outcomeLabel(outcome)}
			</div>
		</div>
	</div>

	<div class="mt-4 mb-5 flex gap-5 border-b border-line">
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

	<form
		method="post"
		action="?/trade"
		use:enhance={() => {
			pending = true;
			return async ({ update, result: response }) => {
				await update({ reset: false });
				pending = false;
				if (response.type === 'success') {
					const done = response.data?.value as { side: string; shares: number; credits: number };
					toast.success(
						`${done.side === 'buy' ? 'Bought' : 'Sold'} ${credits(done.shares)} shares for ${credits(done.credits)}`
					);
					amount = shares = undefined;
				} else if (response.type === 'failure') {
					const message = response.data?.message;
					toast.error(typeof message === 'string' ? message : 'The trade failed');
				}
			};
		}}
	>
		<input type="hidden" name="side" value={side} />
		<input type="hidden" name="outcome" value={outcome} />

		<div class="grid grid-cols-2 gap-2">
			{#each ['yes', 'no'] as const as o (o)}
				<button
					type="button"
					onclick={() => (outcome = o)}
					aria-pressed={outcome === o}
					class={[
						'btn py-3 text-base',
						outcome !== o && 'bg-subtle text-muted hover:text-fg',
						outcome === o && [o === 'yes' ? 'bg-yes' : 'bg-no', 'text-white']
					]}
				>
					{outcomeLabel(o)}
					<span class="font-medium opacity-80">{percent(priceOf(pool, o))}</span>
				</button>
			{/each}
		</div>

		<div class="mt-8">
			<div class="flex items-center justify-between gap-4">
				<div class="shrink-0">
					<label for="trade-input" class="text-lg font-semibold">
						{side === 'buy' ? 'Amount' : 'Shares'}
					</label>
					<div class="flex items-center gap-1 text-xs text-muted">
						{#if side === 'buy'}
							Balance {credits(balance ?? 0)}<Gem class="size-3" />
						{:else}
							You own {credits(owned)}
						{/if}
					</div>
				</div>
				<div class={['flex min-w-0 flex-1 items-baseline justify-end font-bold', inputSize]}>
					<span class="inline-grid min-w-0">
						<span aria-hidden="true" class="invisible col-start-1 row-start-1 whitespace-nowrap">
							{typedText || '0'}
						</span>
						{#if side === 'buy'}
							<input
								id="trade-input"
								name="amount"
								type="number"
								inputmode="numeric"
								min="1"
								step="1"
								required
								placeholder="0"
								aria-invalid={problem ? true : undefined}
								bind:value={amount}
								class="col-start-1 row-start-1 w-0 min-w-full [appearance:textfield] border-0 bg-transparent p-0 text-right [font-size:inherit] [font-weight:inherit] placeholder:text-faint focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none"
							/>
						{:else}
							<input
								id="trade-input"
								name="shares"
								type="number"
								inputmode="numeric"
								min="1"
								step="1"
								required
								placeholder="0"
								aria-invalid={problem ? true : undefined}
								bind:value={shares}
								class="col-start-1 row-start-1 w-0 min-w-full [appearance:textfield] border-0 bg-transparent p-0 text-right [font-size:inherit] [font-weight:inherit] placeholder:text-faint focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none"
							/>
						{/if}
					</span>
					{#if side === 'buy'}
						<Gem class="ml-1.5 size-7 self-center" />
					{/if}
				</div>
			</div>
			<div class="mt-4 flex justify-end gap-1.5">
				{#if side === 'buy'}
					{#each [100, 500, 1000, 10000] as n (n)}
						<button
							type="button"
							class="btn-secondary gap-0.5 px-2.5 py-1.5 text-xs"
							onclick={() => addAmount(n)}
						>
							+{credits(n)}<Gem class="size-3" />
						</button>
					{/each}
				{:else}
					{#each [0.25, 0.5, 0.75, 1] as part (part)}
						<button
							type="button"
							class="btn-secondary px-2.5 py-1.5 text-xs"
							disabled={owned === 0}
							onclick={() => sellPart(part)}
						>
							{part === 1 ? 'Max' : `${part * 100}%`}
						</button>
					{/each}
				{/if}
			</div>
		</div>

		{#if input > 0}
			<div
				id="trade-summary"
				aria-live="polite"
				class="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5"
			>
				<div class="shrink-0">
					<div class="text-lg font-semibold whitespace-nowrap">
						{side === 'buy' ? 'To win' : 'You’ll receive'}
					</div>
					<div class="flex items-center gap-1 text-xs whitespace-nowrap text-muted">
						Avg. price {traded > 0 ? (total / traded).toFixed(1) : '–'}<Gem class="size-3" />
					</div>
				</div>
				<div
					class={[
						'flex min-w-0 items-center gap-1.5 truncate font-bold',
						sizeFor(credits(headline)),
						headline > 0 && 'text-yes'
					]}
				>
					{credits(headline)}<Gem class="size-7 shrink-0" />
				</div>
			</div>
		{/if}

		{#if problem}
			<p class="mt-3 text-xs text-no">{problem}</p>
		{/if}
		{#if loggedIn}
			<button
				class={[
					'mt-6 btn w-full py-3 text-base text-white hover:brightness-110 disabled:opacity-50',
					outcome === 'yes' ? 'bg-yes' : 'bg-no'
				]}
				disabled={pending || input <= 0 || Boolean(problem)}
			>
				{#if pending}
					{side === 'buy' ? 'Buying' : 'Selling'}…
				{:else}
					{side === 'buy' ? 'Buy' : 'Sell'} {outcomeLabel(outcome)}
				{/if}
			</button>
		{:else}
			<a href={resolve('/(auth)/login')} class="mt-6 btn-primary w-full py-3 text-base">
				Log in to trade
			</a>
		{/if}
	</form>

	<p class="mt-4 text-center text-xs text-faint">
		Each share pays {SHARE_PAYOUT} credits if its outcome wins and nothing if it loses.
	</p>
</div>
