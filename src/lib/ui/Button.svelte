<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'primary' | 'secondary' | 'destructive' | 'affirm';
		children: Snippet;
	}

	let { variant = 'primary', children, ...rest }: Props = $props();

	const VARIANTS = {
		primary: 'bg-ink text-paper',
		secondary: 'bg-surface text-ink',
		destructive: 'bg-player-red text-paper',
		affirm: 'bg-player-teal text-paper'
	} as const;
</script>

<button
	{...rest}
	class="{VARIANTS[
		variant
	]} shadow-brutal min-h-11 border-2 border-ink px-6 py-3 font-sans font-semibold uppercase transition-[transform,box-shadow] duration-120 ease-out hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brutal-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0 {rest.class ??
		''}"
>
	{@render children()}
</button>
