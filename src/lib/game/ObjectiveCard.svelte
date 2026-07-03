<script lang="ts">
	import { game } from './state.svelte';
</script>

{#if game.objective}
	<aside
		class="shadow-brutal relative max-w-xs border-2 border-dashed border-ink bg-surface p-5"
		aria-label="Private objective"
	>
		<span
			class="absolute top-0 right-0 bg-player-red px-1.5 py-0.5 font-mono text-[11px] text-paper"
		>
			PRIVATE
		</span>
		<p class="pr-14 text-base">{game.objective.description}</p>
		{#if game.objectiveComplete}
			<p class="mt-2 font-mono text-xs font-semibold text-player-teal">OBJECTIVE COMPLETE.</p>
		{/if}
	</aside>
{/if}
