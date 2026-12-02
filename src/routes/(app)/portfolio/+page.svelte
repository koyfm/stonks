<script lang="ts">
	import Gem from '#lib/components/Gem.svelte';
	import Rep from '#lib/components/Rep.svelte';
	import { X } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { credits, dateTime } from '#lib/format.ts';
	import type { LedgerKind } from '#lib/server/db/market.schema.ts';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let tab = $state<'positions' | 'orders' | 'activity'>('positions');

	const account = $derived(data.account!);
	const cost = $derived(data.positions.reduce((s, p) => s + p.cost, 0));
	const pnl = $derived(data.positions.reduce((s, p) => s + p.value - p.cost, 0));
	const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + credits(Math.abs(n));
	const reasons: Record<LedgerKind, string> = {
		signup: 'Welcome bonus',
		daily: 'Daily credits',
		order_hold: 'Limit order placed',
		order_release: 'Limit order released',
		trade: 'Trade',
		payout: 'Winnings',
		bond_hold: 'Resolution bond',
		bond_return: 'Bond returned',
		bond_reward: 'Dispute reward',
		refund: 'Market cancelled'
	};
</script>

<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
	<div class="card p-5">
		<div class="text-sm text-muted">Portfolio</div>
		<div class="mt-1 flex items-center gap-2 text-3xl font-bold">
			<Gem class="size-7" />
			{credits(account.portfolio)}
		</div>
		<div class="mt-1 text-xs text-muted">Credits plus the current value of your shares</div>
	</div>
	<div class="card p-5">
		<div class="text-sm text-muted">Credits</div>
		<div class="mt-1 flex items-center gap-2 text-3xl font-bold">
			<Gem class="size-7" />
			{credits(account.balance)}
		</div>
		<div class="mt-1 text-xs text-muted">
			{data.held ? `+ ${credits(data.held)} in open orders` : 'Available to trade'}
		</div>
	</div>
	<div class="card p-5">
		<div class="text-sm text-muted">Unrealized profit/loss</div>
		<div
			class={[
				'mt-1 flex items-center gap-2 text-3xl font-bold',
				pnl > 0 ? 'text-yes' : pnl < 0 && 'text-no'
			]}
		>
			<Gem class="size-7" />
			{signed(pnl)}
		</div>
		<div class="mt-1 text-xs text-muted">
			{cost
				? `${signed(Math.round((pnl / cost) * 100))}% on ${credits(cost)} invested`
				: 'No open positions'}
		</div>
	</div>
	<div class="card p-5">
		<div class="text-sm text-muted">Reputation</div>
		<div class="mt-1 flex items-center gap-2 text-3xl font-bold">
			<Rep class="size-7" />
			{account.reputation}
		</div>
		<div class="mt-1 text-xs text-muted">Earned by proposing and disputing correctly</div>
	</div>
</div>

<div class="mt-8 flex gap-6 border-b border-line">
	<button class={['tab', tab === 'positions' && 'tab-active']} onclick={() => (tab = 'positions')}>
		Positions
	</button>
	<button class={['tab', tab === 'orders' && 'tab-active']} onclick={() => (tab = 'orders')}>
		Open orders
	</button>
	<button class={['tab', tab === 'activity' && 'tab-active']} onclick={() => (tab = 'activity')}>
		History
	</button>
</div>

<div class="mt-4 overflow-x-auto card px-4">
	<table class="muted-table w-full text-sm">
		{#if tab === 'positions'}
			<thead class="border-b border-line text-left">
				<tr>
					<th class="font-medium">Market</th>
					<th class="font-medium">Avg → Now</th>
					<th class="text-right font-medium">Shares</th>
					<th class="text-right font-medium">Value</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-line">
				{#each data.positions as p (p.market.id + p.outcome)}
					<tr>
						<td class="py-3">
							<a
								href={resolve('/market/[id]', { id: p.market.id })}
								class="font-medium hover:underline"
							>
								{p.market.question}
							</a>
							<OutcomeTag outcome={p.outcome} />
						</td>
						<td>{(p.cost / p.shares).toFixed(1)} → {Math.round(p.price)}</td>
						<td class="text-right">{credits(p.shares)}</td>
						<td class="text-right font-semibold">
							<Gem class="size-3.5" />
							{credits(p.value)}
							<span
								class={[
									'block text-xs',
									p.value > p.cost ? 'text-yes' : p.value < p.cost ? 'text-no' : 'text-muted'
								]}
							>
								{signed(p.value - p.cost)}
								({signed(Math.round(((p.value - p.cost) / p.cost) * 100))}%)
							</span>
						</td>
					</tr>
				{:else}
					<tr><td colspan="4" class="py-12 text-center text-muted">No open positions.</td></tr>
				{/each}
			</tbody>
		{:else if tab === 'orders'}
			<thead class="border-b border-line text-left">
				<tr>
					<th class="font-medium">Market</th>
					<th class="font-medium">Side</th>
					<th class="text-right font-medium">Price</th>
					<th class="text-right font-medium">Filled</th>
					<th class="text-right font-medium">Total</th>
					<th></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-line">
				{#each data.orders as o (o.id)}
					<tr>
						<td class="py-3">
							<a
								href={resolve('/market/[id]', { id: o.marketId })}
								class="font-medium hover:underline"
							>
								{o.question}
							</a>
						</td>
						<td class="whitespace-nowrap">
							<span class="capitalize">{o.side}</span>
							<OutcomeTag outcome={o.outcome} />
						</td>
						<td class="text-right whitespace-nowrap"><Gem class="size-3.5" /> {o.price}</td>
						<td class="text-right">{credits(o.shares - o.remaining)} / {credits(o.shares)}</td>
						<td class="text-right font-semibold whitespace-nowrap">
							<Gem class="size-3.5" />
							{credits(o.remaining * o.price)}
						</td>
						<td class="text-right">
							<form method="post" action="?/cancel" use:enhance>
								<input type="hidden" name="orderId" value={o.id} />
								<button
									class="btn-secondary px-2.5 py-1 text-xs hover:border-no hover:bg-no/10 hover:text-no"
								>
									<X class="size-3.5" /> Cancel
								</button>
							</form>
						</td>
					</tr>
				{:else}
					<tr><td colspan="6" class="py-12 text-center text-muted">No open orders.</td></tr>
				{/each}
			</tbody>
		{:else}
			<tbody class="divide-y divide-line">
				{#each data.activity as entry (entry.id)}
					<tr>
						<td class="py-3">
							<div class="font-medium">{reasons[entry.kind]}</div>
							{#if entry.question && entry.marketId}
								<a
									href={resolve('/market/[id]', { id: entry.marketId })}
									class="text-xs text-muted hover:underline"
								>
									{entry.question}
								</a>
							{/if}
						</td>
						<td class="text-muted">{dateTime(entry.createdAt)}</td>
						<td class={['text-right font-semibold', entry.amount > 0 ? 'text-yes' : 'text-fg']}>
							<Gem class="size-3.5" />
							{signed(entry.amount)}
						</td>
					</tr>
				{:else}
					<tr><td class="py-12 text-center text-muted">Nothing yet.</td></tr>
				{/each}
			</tbody>
		{/if}
	</table>
</div>
