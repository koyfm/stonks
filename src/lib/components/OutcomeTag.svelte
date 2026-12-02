<script lang="ts">
	import { outcomeLabel } from '#lib/outcome.ts';
	import type { Outcome } from '#lib/server/db/market.schema.ts';

	let { outcome }: { outcome: Outcome } = $props();
</script>

<span class={['font-semibold', outcome === 'yes' ? 'text-yes' : 'text-no']}>
	{outcomeLabel(outcome)}
</span>
