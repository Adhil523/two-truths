<script lang="ts">
	import ShapeGlyph from './ShapeGlyph.svelte';

	interface Props {
		seat: number;
		name: string;
	}

	let { seat, name }: Props = $props();
</script>

<span class="inline-flex items-center gap-2">
	<ShapeGlyph {seat} />
	<span class="font-sans font-semibold">{name}</span>
</span>
