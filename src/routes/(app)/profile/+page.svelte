<script lang="ts">
	import { accessLabels } from '#lib/access.ts';
	import Gem from '#lib/components/Gem.svelte';
	import Rep from '#lib/components/Rep.svelte';
	import { Check, Clock, KeyRound, Link, X } from '@lucide/svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { credits, dateTime, signed, trend } from '#lib/format.ts';
	import { ledgerReasons } from '#lib/ledger.ts';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type Tab = 'positions' | 'orders' | 'activity' | 'account';
	const tabs: Tab[] = ['positions', 'orders', 'activity', 'account'];

	function initialTab(): Tab {
		if (form?.accountError) return 'account';
		const requested = page.url.searchParams.get('tab') as Tab | null;
		if (requested && tabs.includes(requested)) return requested;
		return 'positions';
	}

	let tab = $state(initialTab());

	const linkErrors: Record<string, string> = {
		email_does_not_match: 'The email at your provider must match your account email.',
		account_already_linked_to_different_user: 'This login is already used by another account.'
	};
	const accountError = $derived.by(() => {
		if (form?.accountError) return form.accountError;
		const error = page.url.searchParams.get('error');
		if (!error) return null;
		return linkErrors[error] ?? 'Could not connect your account, please try again.';
	});

	const account = $derived(data.account!);
	const cost = $derived(data.positions.reduce((s, p) => s + p.cost, 0));
	const pnl = $derived(data.positions.reduce((s, p) => s + p.value - p.cost, 0));
</script>

<div class="mb-6 flex items-center gap-4">
	<div
		class="flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-accent to-fuchsia-500 text-2xl font-semibold text-white"
	>
		{account.name.slice(0, 1).toUpperCase()}
	</div>
	<div>
		<h1 class="text-2xl font-bold">{account.name}</h1>
		<div class="text-sm text-muted">
			{data.email}
			{#each accessLabels(account.access) as label (label)}
				· {label}
			{/each}
		</div>
	</div>
</div>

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
		<div class={['mt-1 flex items-center gap-2 text-3xl font-bold', trend(pnl)]}>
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
	<button class={['tab', tab === 'account' && 'tab-active']} onclick={() => (tab = 'account')}>
		Account
	</button>
</div>

{#if tab === 'account'}
	<div class="mt-4 card p-5">
		<h2 class="font-semibold">Login methods</h2>
		<ul class="mt-3 divide-y divide-line text-sm">
			<li class="flex items-center justify-between gap-4 py-3">
				<span class="flex items-center gap-2"><KeyRound class="size-4" /> Password</span>
				<span class="text-muted">{data.hasPassword ? 'Enabled' : 'Not set'}</span>
			</li>
			{#if data.sso}
				<li class="flex items-center justify-between gap-4 py-3">
					<span class="flex items-center gap-2"><Link class="size-4" /> {data.sso.name}</span>
					{#if data.sso.connected}
						<span class="flex items-center gap-3">
							<span class="flex items-center gap-1 text-yes">
								<Check class="size-4" /> Connected
							</span>
							{#if data.hasPassword}
								<form method="post" action="?/disconnect" use:enhance>
									<button
										class="btn-secondary px-3 py-1.5 hover:border-no hover:bg-no/10 hover:text-no"
									>
										Disconnect
									</button>
								</form>
							{/if}
						</span>
					{:else if data.hasPassword}
						<form method="post" action="?/connect">
							<button class="btn-secondary px-3 py-1.5">Connect {data.sso.name}</button>
						</form>
					{:else}
						<span class="text-muted">Not connected</span>
					{/if}
				</li>
			{/if}
		</ul>
		{#if data.sso && !data.sso.connected && data.hasPassword}
			<p class="mt-2 text-xs text-muted">Your {data.sso.name} email must match {data.email}.</p>
		{/if}
		{#if accountError}
			<p class="mt-3 notice-error">{accountError}</p>
		{/if}
	</div>
{:else}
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
								<span class={['block text-xs', trend(p.value - p.cost)]}>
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
								<div class="font-medium">{ledgerReasons[entry.kind]}</div>
								{#if entry.question && entry.marketId}
									<a
										href={resolve('/market/[id]', { id: entry.marketId })}
										class="text-xs text-muted hover:underline"
									>
										{entry.question}
									</a>
								{/if}
							</td>
							<td class="whitespace-nowrap text-muted">
								<Clock class="inline size-3.5 align-[-0.15em]" />
								{dateTime(entry.createdAt)}
							</td>
							<td class={['text-right font-semibold', trend(entry.amount)]}>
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
{/if}
