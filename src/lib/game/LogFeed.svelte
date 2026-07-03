<script lang="ts">
	import { game } from './state.svelte';

	const visible = $derived(game.logs.slice(-5));

	function stamp(t: number): string {
		const m = Math.floor(t / 60);
		const s = t % 60;
		return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}
</script>

<div aria-live="polite" class="w-full max-w-[360px] font-mono text-[13px] leading-relaxed">
	{#each visible as line, i (game.logs.length - visible.length + i)}
		<p class={i < visible.length - 2 ? 'opacity-40' : ''}>
			<span class="text-ink-muted">&gt; [{stamp(line.t)}]</span>
			{line.text}
		</p>
	{/each}
</div>
