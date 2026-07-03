<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import GameCanvas from '$lib/game/GameCanvas.svelte';
	import { connect, disconnect, game } from '$lib/game/state.svelte';

	onMount(() => {
		const name = page.url.searchParams.get('name') ?? '';
		connect(name);
		return () => disconnect();
	});
</script>

<svelte:head><title>Two Truths</title></svelte:head>

<main class="min-h-screen p-6">
	{#if game.status === 'connected'}
		<GameCanvas />
	{:else if game.status === 'error'}
		<p class="font-mono text-sm">CONNECTION FAILED. {game.error}</p>
	{:else}
		<p class="font-mono text-sm">CONNECTING...</p>
	{/if}
</main>
