<script lang="ts">
	import { seatColor, seatShape } from '@two-truths/shared';

	interface Props {
		seat: number;
		size?: number;
	}

	let { seat, size = 18 }: Props = $props();

	const shape = $derived(seatShape(seat));
	const color = $derived(seatColor(seat));
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 20 20"
	aria-hidden="true"
	class="inline-block shrink-0"
>
	{#if shape === 'circle'}
		<circle cx="10" cy="10" r="8" fill={color} stroke="#17171B" stroke-width="2" />
	{:else if shape === 'square'}
		<rect x="2" y="2" width="16" height="16" fill={color} stroke="#17171B" stroke-width="2" />
	{:else if shape === 'triangle'}
		<polygon points="10,2 18.5,17.5 1.5,17.5" fill={color} stroke="#17171B" stroke-width="2" />
	{:else}
		<polygon points="10,1 19,10 10,19 1,10" fill={color} stroke="#17171B" stroke-width="2" />
	{/if}
</svg>
