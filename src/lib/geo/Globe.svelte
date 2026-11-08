<script>
	import { onMount } from 'svelte';
	import { GlobeView } from './GlobeView.js';
	import { globe } from './controller.js';

	/**
	 * @type {{
	 *   world: import('../data/world.js').World,
	 *   style?: import('./GlobeView.js').GlobeStyle,
	 *   mode?: 'globe' | 'flat',
	 *   insets?: { top?: number, right?: number, bottom?: number, left?: number },
	 *   autoRotate?: boolean,
	 *   reducedMotion?: boolean,
	 *   onpick?: (id: string | null, pt: { x: number, y: number }) => void,
	 *   onhover?: (id: string | null, pt: { x: number, y: number }) => void,
	 *   oninteract?: () => void
	 * }}
	 */
	let {
		world,
		style = {},
		mode = 'globe',
		insets = {},
		autoRotate = false,
		reducedMotion = false,
		onpick,
		onhover,
		oninteract
	} = $props();

	/** @type {HTMLCanvasElement} */
	let canvas;
	/** @type {GlobeView | null} */
	let view = $state.raw(null);

	onMount(() => {
		const v = new GlobeView(canvas, world, {
			mode,
			onPick: (id, pt) => onpick?.(id, pt),
			onHover: (id, pt) => onhover?.(id, pt),
			onInteract: () => oninteract?.()
		});
		view = v;
		globe.view = v;
		return () => {
			v.destroy();
			if (globe.view === v) globe.view = null;
		};
	});

	$effect(() => {
		view?.setStyle(style);
	});
	$effect(() => {
		view?.setMode(mode);
	});
	$effect(() => {
		view?.setInsets(insets);
	});
	$effect(() => {
		view?.setAutoRotate(autoRotate);
	});
	$effect(() => {
		view?.setReducedMotion(reducedMotion);
	});
</script>

<canvas bind:this={canvas} class="globe" aria-label="Interactive world map"></canvas>

<style>
	.globe {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		touch-action: none;
		cursor: grab;
		z-index: 0;
		animation: globe-in 1.2s var(--ease-out) both;
	}

	.globe:active {
		cursor: grabbing;
	}

	@keyframes globe-in {
		from {
			opacity: 0;
		}
	}
</style>
