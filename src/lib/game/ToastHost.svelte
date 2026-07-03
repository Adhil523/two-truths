<script lang="ts">
	import { game } from './state.svelte';

	let current = $state<{ key: number; text: string } | null>(null);
	let processed = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Watch the log feed for toast-worthy notices; latest wins, 4s dwell.
	$effect(() => {
		const logs = game.logs;
		for (; processed < logs.length; processed++) {
			const entry = logs[processed];
			if (!entry.toast) continue;
			current = { key: processed, text: entry.text };
			clearTimeout(timer);
			timer = setTimeout(() => (current = null), 4000);
		}
		return () => clearTimeout(timer);
	});
</script>

{#if current}
	{#key current.key}
		<div
			class="shadow-brutal-sm toast-in fixed top-4 left-1/2 z-50 -translate-x-1/2 border-2 border-ink bg-surface px-4 py-2 font-mono text-sm motion-reduce:animate-none"
			role="status"
		>
			{current.text}
		</div>
	{/key}
{/if}

<style>
	@keyframes toast-slide {
		from {
			transform: translate(-50%, -16px);
			opacity: 0;
		}
		to {
			transform: translate(-50%, 0);
			opacity: 1;
		}
	}
	.toast-in {
		animation: toast-slide 120ms ease-out;
	}
</style>
