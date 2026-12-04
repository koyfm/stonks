<script lang="ts">
	import type { MarketStatus } from '#lib/server/db/market.schema.ts';

	let { status, closed }: { status: MarketStatus; closed: boolean } = $props();

	const badges: Record<MarketStatus, { label: string; color: string }> = {
		pending: { label: 'Awaiting approval', color: 'text-warn' },
		rejected: { label: 'Rejected', color: 'text-no' },
		open: { label: 'Live', color: 'text-yes' },
		proposed: { label: 'Resolution proposed', color: 'text-accent' },
		disputed: { label: 'Disputed', color: 'text-warn' },
		resolved: { label: 'Resolved', color: 'text-muted' },
		cancelled: { label: 'Cancelled', color: 'text-muted' }
	};

	const live = $derived(status === 'open' && !closed);
	const badge = $derived(
		status === 'open' && closed
			? { label: 'Awaiting resolution', color: 'text-muted' }
			: badges[status]
	);
</script>

<span class={['inline-flex items-center gap-1.5 text-sm font-medium', badge.color]}>
	<span class={['size-1.5 rounded-full bg-current', live && 'animate-pulse']}></span>
	{badge.label}
</span>
