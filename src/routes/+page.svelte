<script lang="ts">
	import { resolve } from '$app/paths';
	import ShapeGlyph from '$lib/ui/ShapeGlyph.svelte';
</script>

<svelte:head><title>Two Truths</title></svelte:head>

<main class="mx-auto flex min-h-screen w-full max-w-180 flex-col justify-center gap-6 p-6">
	<div class="flex items-center gap-3">
		{#each [0, 1, 2, 3] as seat (seat)}
			<ShapeGlyph {seat} size={28} />
		{/each}
	</div>

	<h1 class="font-sans text-5xl font-bold tracking-tight uppercase">Two Truths</h1>

	<p class="max-w-prose text-base">
		A social deduction game with no impostor. Every player has a small private objective that
		quietly conflicts with someone else's. Spot the pattern, not the liar.
	</p>

	<a
		href={resolve('/game')}
		class="shadow-brutal inline-block self-start border-2 border-ink bg-ink px-6 py-3 font-sans font-semibold text-paper uppercase transition-[transform,box-shadow] duration-120 ease-out hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brutal-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none"
	>
		Join a game
	</a>
</main>
