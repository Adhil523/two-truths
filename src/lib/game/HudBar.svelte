<script lang="ts">
	import Button from '$lib/ui/Button.svelte';
	import { game, sendMeetingCall } from './state.svelte';

	const minutes = $derived(Math.floor(game.timeLeft / 60));
	const seconds = $derived(game.timeLeft % 60);
	const clock = $derived(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
	const critical = $derived(game.timeLeft <= 30 && game.phase === 'live');

	const PHASE_LABEL: Record<string, string> = {
		lobby: 'LOBBY',
		live: 'LIVE',
		meeting: 'MEETING',
		results: 'RESULTS'
	};
</script>

<header class="grid w-full grid-cols-3 items-center border-b-2 border-ink bg-paper px-6 py-3">
	<span class="font-mono text-sm font-semibold uppercase">{PHASE_LABEL[game.phase]}</span>

	<span
		class="justify-self-center font-mono text-2xl tabular-nums {critical
			? 'font-bold text-player-red'
			: 'font-semibold text-ink'}"
	>
		{clock}
	</span>

	<span class="flex items-center justify-end gap-4">
		<span class="font-mono text-sm font-semibold">TASKS {game.tasksDone}/{game.tasksTotal}</span>
		{#if game.phase === 'live'}
			<Button variant="destructive" class="px-4 py-2 text-sm" onclick={() => sendMeetingCall()}>
				Call meeting
			</Button>
		{/if}
	</span>
</header>
