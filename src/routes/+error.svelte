<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<div class="flex flex-col items-center py-24 text-center">
	<div class="text-6xl font-bold text-faint">{page.status}</div>
	<p class="mt-4 text-lg font-semibold">{page.error?.message}</p>
	<a href={resolve('/')} class="mt-6 btn-primary">Back to markets</a>
</div>
