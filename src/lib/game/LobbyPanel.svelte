<script lang="ts">
	import { MAX_PLAYERS, MIN_PLAYERS_TO_START } from '@two-truths/shared';
	import Button from '$lib/ui/Button.svelte';
	import PlayerChip from '$lib/ui/PlayerChip.svelte';
	import { game, sendGameStart } from './state.svelte';

	const players = $derived(Object.values(game.players).sort((a, b) => a.seat - b.seat));
	const isHost = $derived(
		players.length > 0 && players[0].sessionId === game.sessionId
	);
	const canStart = $derived(players.length >= MIN_PLAYERS_TO_START);
</script>

<section class="shadow-brutal w-full max-w-180 border-2 border-ink bg-surface p-6">
	<h2 class="font-sans text-xl font-bold tracking-wide uppercase">Lobby</h2>
	<hr class="mt-3 border-t border-line" />

	<p class="mt-4 font-mono text-sm text-ink-muted">
		PLAYERS {players.length}/{MAX_PLAYERS}
	</p>

	<ul class="mt-4 flex flex-col gap-2">
		{#each players as player (player.sessionId)}
			<li class="flex items-center gap-2">
				<PlayerChip seat={player.seat} name={player.name} />
				{#if player.sessionId === game.sessionId}
					<span class="font-mono text-xs text-ink-muted">YOU</span>
				{/if}
			</li>
		{/each}
	</ul>

	<div class="mt-6">
		{#if isHost}
			<Button onclick={() => sendGameStart()} disabled={!canStart}>Start round</Button>
			{#if !canStart}
				<p class="mt-3 font-mono text-sm text-ink-muted">
					WAITING FOR PLAYERS. {MIN_PLAYERS_TO_START} REQUIRED.
				</p>
			{/if}
		{:else}
			<p class="font-mono text-sm text-ink-muted">WAITING FOR HOST.</p>
		{/if}
	</div>
</section>
