<script lang="ts">
	import { page } from '$app/state';
	import MarketAvatar from '#lib/components/MarketAvatar.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { date, percent, volume } from '#lib/format.ts';
	import OutcomeTag from '#lib/components/OutcomeTag.svelte';
	import PriceChart from '#lib/components/PriceChart.svelte';
	import type { PricePoint } from '#lib/history.ts';
	import AdminPanel from './AdminPanel.svelte';
	import OrderBook from './OrderBook.svelte';
	import ResolutionPanel from './ResolutionPanel.svelte';
	import ReviewPanel from './ReviewPanel.svelte';
	import RecentTrades from './RecentTrades.svelte';
	import TradePanel from './TradePanel.svelte';
	import YourActivity from './YourActivity.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const m = $derived(data.market);
	const tradable = $derived(m.status === 'open' && data.now < m.closesAt);
	const account = $derived(data.account);

	let hovered = $state<PricePoint | null>(null);

	function chartEnd() {
		const ended = m.resolvedAt ?? m.closesAt;
		if (ended < data.now) return ended;
		return data.now;
	}
</script>

<svelte:head>
	<title>{m.question} · Stonks</title>
</svelte:head>

{#snippet resolutionPanel()}
	<ResolutionPanel
		market={m}
		resolution={data.resolution}
		now={data.now}
		userId={account?.id ?? null}
		canDecide={data.canDecide}
		result={form}
		settings={data.settings}
	/>
{/snippet}

<div class="grid gap-8 lg:grid-cols-[1fr_22rem]">
	<div class="min-w-0 space-y-6">
		<header class="flex items-start gap-4">
			<MarketAvatar market={m} size="lg" />
			<div class="min-w-0">
				<h1 class="text-2xl leading-tight font-bold sm:text-[1.65rem]">{m.question}</h1>
				<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
					<StatusBadge status={m.status} closed={!tradable} />
					<span>{volume(m.volume)} Vol.</span>
					<span>{tradable ? 'Ends' : 'Ended'} {date(m.closesAt)}</span>
					<span>Created by <span class="text-fg">{data.creatorName}</span></span>
				</div>
			</div>
		</header>

		{#if m.status === 'cancelled' || m.status === 'rejected'}
			<div class="text-3xl font-bold text-muted capitalize">{m.status}</div>
		{:else if m.status === 'resolved'}
			<div class="text-3xl font-bold">Resolved <OutcomeTag outcome={m.outcome!} /></div>
		{:else}
			<div class="flex items-baseline gap-2">
				<span class="text-4xl font-bold text-accent">{percent(hovered?.price ?? data.chance)}</span>
				<span class="text-lg font-semibold text-accent">chance</span>
			</div>
		{/if}

		<PriceChart
			history={data.history}
			end={chartEnd()}
			current={tradable ? data.chance : undefined}
			bind:hovered
		/>

		<YourActivity market={m} positions={data.positions} orders={data.orders} />

		<OrderBook book={data.book} lastPrice={m.lastPrice} />

		<section class="card p-4">
			<h2 class="card-title">Rules</h2>
			<p class="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{m.rules}</p>
		</section>

		{#if tradable}
			{@render resolutionPanel()}
		{/if}

		<RecentTrades trades={data.trades} />
	</div>

	<aside class="lg:sticky lg:top-24 lg:self-start">
		{#if tradable}
			{#key m.id}
				<TradePanel
					book={data.book}
					chance={data.chance}
					balance={account?.balance ?? null}
					available={data.available}
					loggedIn={Boolean(account)}
					initialOutcome={page.url.searchParams.get('outcome') === 'no' ? 'no' : 'yes'}
					result={form?.action === 'order' ? form : null}
				/>
			{/key}
		{:else if m.status === 'pending' || m.status === 'rejected'}
			<ReviewPanel
				status={m.status}
				rejectionReason={m.rejectionReason}
				canApprove={data.canApprove}
				message={form?.action === 'review' && 'message' in form ? (form.message ?? null) : null}
			/>
		{:else if m.status === 'cancelled'}
			<section class="card p-4 text-sm text-muted">
				An admin cancelled this market. Open orders were released and everyone got back what they
				paid for their shares.
			</section>
		{:else}
			{@render resolutionPanel()}
		{/if}
		{#if data.isAdmin}
			<AdminPanel
				status={m.status}
				message={form?.action === 'admin' && 'message' in form ? (form.message ?? null) : null}
			/>
		{/if}
	</aside>
</div>
