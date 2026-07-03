<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Button from '$lib/ui/Button.svelte';
	import PlayerChip from '$lib/ui/PlayerChip.svelte';
	import GameCanvas from '$lib/game/GameCanvas.svelte';
	import HudBar from '$lib/game/HudBar.svelte';
	import LobbyPanel from '$lib/game/LobbyPanel.svelte';
	import LogFeed from '$lib/game/LogFeed.svelte';
	import ObjectiveCard from '$lib/game/ObjectiveCard.svelte';
	import PhaseBanner from '$lib/game/PhaseBanner.svelte';
	import ToastHost from '$lib/game/ToastHost.svelte';
	import { connect, disconnect, game } from '$lib/game/state.svelte';

	let name = $state('');

	function join() {
		connect(name);
	}

	onMount(() => {
		const preset = page.url.searchParams.get('name');
		if (preset) {
			name = preset;
			connect(preset);
		}
		return () => disconnect();
	});
</script>

<svelte:head><title>Two Truths</title></svelte:head>

{#if game.status !== 'connected'}
	<main class="mx-auto flex min-h-screen w-full max-w-180 flex-col justify-center gap-6 p-6">
		<h1 class="font-sans text-3xl font-bold">Two Truths</h1>

		{#if game.status === 'connecting'}
			<p class="font-mono text-sm">CONNECTING...</p>
		{:else}
			<form
				class="shadow-brutal flex w-full flex-col items-start gap-4 border-2 border-ink bg-surface p-6"
				onsubmit={(e) => {
					e.preventDefault();
					join();
				}}
			>
				<label class="flex w-full flex-col gap-2">
					<span class="font-sans font-semibold uppercase">Enter ID</span>
					<input
						type="text"
						bind:value={name}
						maxlength={16}
						autocomplete="off"
						spellcheck="false"
						class="shadow-brutal-sm w-full border-2 border-ink bg-surface px-3 py-2.5 font-mono"
					/>
				</label>
				<Button type="submit">Join game</Button>
				{#if game.status === 'error'}
					<p class="font-mono text-sm text-player-red">CONNECTION FAILED. {game.error}</p>
				{/if}
			</form>
		{/if}
	</main>
{:else}
	<div class="flex h-screen flex-col">
		<ToastHost />
		<PhaseBanner />

		{#if game.phase === 'lobby'}
			<main class="flex flex-1 items-center justify-center p-6">
				<LobbyPanel />
			</main>
		{:else if game.phase === 'live'}
			<HudBar />
			<main class="relative flex flex-1 items-center justify-center overflow-hidden p-6">
				<GameCanvas />
				<div class="absolute bottom-6 left-6">
					<ObjectiveCard />
				</div>
				<div class="absolute right-6 bottom-6">
					<LogFeed />
				</div>
			</main>
		{:else if game.phase === 'meeting'}
			<HudBar />
			<main class="mx-auto grid w-full max-w-5xl flex-1 gap-6 p-6 md:grid-cols-[3fr_2fr]">
				<section class="shadow-brutal border-2 border-ink bg-surface p-6">
					<h2 class="font-sans text-base font-bold tracking-wide uppercase">Discussion</h2>
					<hr class="mt-3 border-t border-line" />
					<div class="mt-4">
						<LogFeed />
					</div>
				</section>
				<section class="shadow-brutal border-2 border-ink bg-surface p-6">
					<h2 class="font-sans text-base font-bold tracking-wide uppercase">Claim</h2>
					<hr class="mt-3 border-t border-line" />
					<p class="mt-4 font-mono text-sm text-ink-muted">AWAITING CLAIM.</p>
				</section>
			</main>
		{:else}
			<main class="mx-auto flex w-full max-w-180 flex-1 flex-col justify-center gap-6 p-6">
				<section class="shadow-brutal-lg border-[3px] border-ink bg-surface p-6">
					<h2 class="font-sans text-4xl font-bold tracking-tight uppercase">Results</h2>
					<hr class="mt-4 border-t border-line" />

					{#if game.results}
						<p class="mt-4 font-mono text-sm">
							TASKS {game.results.tasksDone}/{game.results.tasksTotal} —
							{game.results.sharedWin ? 'SHARED WIN.' : 'SHARED LOSS.'}
						</p>
						<ul class="mt-6 flex flex-col gap-4">
							{#each game.results.players as result (result.sessionId)}
								<li class="flex flex-col gap-1 border-b border-line pb-4">
									<div class="flex items-center gap-3">
										<PlayerChip seat={result.seat} name={result.name} />
										<span
											class="font-mono text-xs font-semibold {result.objectiveComplete
												? 'text-player-teal'
												: 'text-player-red'}"
										>
											{result.objectiveComplete ? 'COMPLETE' : 'INCOMPLETE'}
										</span>
										{#if result.exposed}
											<span class="bg-player-red px-1.5 font-mono text-xs text-paper">EXPOSED</span>
										{/if}
									</div>
									<p class="text-sm text-ink-muted">{result.objectiveDescription}</p>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="mt-4 font-mono text-sm">COMPILING RESULTS...</p>
					{/if}
				</section>
			</main>
		{/if}
	</div>
{/if}
