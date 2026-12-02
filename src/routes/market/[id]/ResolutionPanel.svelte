<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { AlertDialog } from 'bits-ui';
	import type { Settings } from '#lib/config.ts';
	import { credits, dateTime } from '#lib/format.ts';
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let {
		market,
		resolution,
		now,
		userId,
		canDecide,
		result,
		settings
	}: {
		market: { status: string; closesAt: Date; outcome: Outcome | null };
		resolution: {
			outcome: Outcome;
			status: string;
			proposerId: string;
			proposerName: string;
			proposedAt: Date;
			disputerName: string | null;
			disputedAt: Date | null;
			deciderName: string | null;
			decidedAt: Date | null;
			disputeDeadline: Date;
			bond: number;
		} | null;
		now: Date;
		userId: string | null;
		canDecide: boolean;
		result: { action: string; message?: string } | null;
		settings: Settings;
	} = $props();

	let confirmDispute = $state(false);

	const closed = $derived(now >= market.closesAt);
	const error = $derived(
		result && ['propose', 'dispute', 'decide'].includes(result.action) ? result.message : undefined
	);
</script>

{#snippet choice(action: string, verb: string)}
	<form method="post" action="?/{action}" use:enhance class="mt-3 grid grid-cols-2 gap-2">
		<button name="outcome" value="yes" class="btn-yes py-2.5">{verb} Yes</button>
		<button name="outcome" value="no" class="btn-no py-2.5">{verb} No</button>
	</form>
{/snippet}

<section class="card p-4">
	<h2 class="card-title">Resolution</h2>

	{#if resolution}
		<ol class="mt-4 space-y-4 border-l-2 border-line pl-5 text-sm">
			<li class="relative">
				<span
					class="absolute top-1 -left-[1.6rem] size-3 rounded-full border-2 border-surface bg-accent"
				></span>
				<div class="font-semibold">Proposed: {outcomeLabel(resolution.outcome)}</div>
				<div class="text-muted">
					by {resolution.proposerName} · {dateTime(resolution.proposedAt)}
				</div>
			</li>
			{#if resolution.disputedAt}
				<li class="relative">
					<span
						class="absolute top-1 -left-[1.6rem] size-3 rounded-full border-2 border-surface bg-warn"
					></span>
					<div class="font-semibold text-warn">Disputed</div>
					<div class="text-muted">
						by {resolution.disputerName} · {dateTime(resolution.disputedAt)}
					</div>
				</li>
			{/if}
			{#if market.status === 'resolved' && market.outcome}
				<li class="relative">
					<span
						class="absolute top-1 -left-[1.6rem] size-3 rounded-full border-2 border-surface bg-yes"
					></span>
					<div class="font-semibold">Final outcome: {outcomeLabel(market.outcome)}</div>
					<div class="text-muted">
						{resolution.deciderName ? `Decided by ${resolution.deciderName}` : 'No dispute'}
						{#if resolution.decidedAt}· {dateTime(resolution.decidedAt)}{/if}
					</div>
				</li>
			{/if}
		</ol>
	{/if}

	{#if market.status === 'open' && !closed}
		<p class="mt-2 text-sm text-muted">
			Once trading closes on {dateTime(market.closesAt)}, anyone with at least
			{settings.minReputationToResolve} reputation can propose the outcome by posting a
			{credits(settings.resolutionBond)} credit bond.
		</p>
	{:else if market.status === 'open'}
		<p class="mt-2 text-sm text-muted">
			Trading has closed. Propose the outcome by posting a {credits(settings.resolutionBond)} credit bond.
			If nobody disputes it within {settings.disputeWindowHours} hours it becomes final and you get the
			bond back.
		</p>
		{#if userId}
			{@render choice('propose', 'Propose')}
		{:else}
			<a href={resolve('/(auth)/login')} class="mt-3 btn-secondary block text-center">
				Log in to propose
			</a>
		{/if}
	{:else if market.status === 'proposed' && resolution}
		<p class="mt-4 text-sm text-muted">
			Becomes final on {dateTime(resolution.disputeDeadline)} unless disputed. Disputing requires a matching
			{credits(resolution.bond)} credit bond; a resolver then decides and whoever was wrong loses their
			bond and reputation.
		</p>
		{#if userId && userId !== resolution.proposerId}
			<AlertDialog.Root bind:open={confirmDispute}>
				<AlertDialog.Trigger class="mt-3 btn-secondary w-full text-warn">
					Dispute this proposal
				</AlertDialog.Trigger>
				<AlertDialog.Portal>
					<AlertDialog.Overlay class="fixed inset-0 z-40 bg-black/50" />
					<AlertDialog.Content
						class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 card p-6 text-fg shadow-2xl"
					>
						<AlertDialog.Title class="text-lg font-semibold">
							Dispute this proposal?
						</AlertDialog.Title>
						<AlertDialog.Description class="mt-2 text-sm text-muted">
							You'll put up a {credits(resolution.bond)} credit bond. A resolver decides the outcome;
							if the proposal was right you lose the bond and reputation.
						</AlertDialog.Description>
						<form
							method="post"
							action="?/dispute"
							use:enhance={() => {
								confirmDispute = false;
							}}
							class="mt-6 flex justify-end gap-2"
						>
							<AlertDialog.Cancel type="button" class="btn-secondary">Cancel</AlertDialog.Cancel>
							<button class="btn bg-warn text-white hover:brightness-110">Dispute</button>
						</form>
					</AlertDialog.Content>
				</AlertDialog.Portal>
			</AlertDialog.Root>
		{/if}
	{:else if market.status === 'disputed'}
		{#if canDecide}
			<p class="mt-4 text-sm text-muted">As a resolver, decide the correct outcome.</p>
			{@render choice('decide', 'Resolve')}
		{:else}
			<p class="mt-4 text-sm text-muted">Waiting for a resolver to decide.</p>
		{/if}
	{/if}

	{#if error}
		<p class="mt-3 notice-error">{error}</p>
	{/if}
</section>
