<script lang="ts">
	import { game } from './state.svelte';

	const BANNERS: Record<string, string> = {
		live: 'LIVE PHASE',
		meeting: 'MEETING',
		results: 'RESULTS'
	};

	let banner = $state<{ key: string; text: string } | null>(null);
	let previous = game.phase;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Phase changes are hard cuts announced by a display banner (§8).
	$effect(() => {
		const phase = game.phase;
		if (phase !== previous) {
			previous = phase;
			const text = BANNERS[phase];
			if (text) {
				banner = { key: phase + Date.now(), text };
				clearTimeout(timer);
				timer = setTimeout(() => (banner = null), 1500);
			}
		}
		return () => clearTimeout(timer);
	});
</script>

{#if banner}
	{#key banner.key}
		<div
			class="pointer-events-none fixed inset-x-0 top-1/3 z-50 flex justify-center"
			aria-hidden="true"
		>
			<span
				class="stamp-in border-2 border-ink bg-ink px-8 py-4 font-sans text-5xl font-bold tracking-tight text-paper uppercase motion-reduce:animate-none"
			>
				{banner.text}
			</span>
		</div>
	{/key}
{/if}

<style>
	@keyframes stamp {
		from {
			transform: scale(1.05);
		}
		to {
			transform: scale(1);
		}
	}
	.stamp-in {
		animation: stamp 120ms ease-out;
	}
</style>
