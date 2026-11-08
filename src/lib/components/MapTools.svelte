<script>
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import LocateFixed from '@lucide/svelte/icons/locate-fixed';
	import Earth from '@lucide/svelte/icons/earth';
	import MapIcon from '@lucide/svelte/icons/map';
	import { settings } from '../state/settings.svelte.js';
	import { globe } from '../geo/controller.js';

	/** @type {{ onreset?: () => void }} */
	let { onreset } = $props();

	function toggleView() {
		settings.view = settings.view === 'globe' ? 'flat' : 'globe';
	}
</script>

<div class="tools" role="toolbar" aria-label="Map controls">
	<button class="icon-btn" onclick={() => globe.zoomOut()} aria-label="Zoom out" title="Zoom out (−)">
		<ZoomOut size={18} />
	</button>
	<button class="icon-btn" onclick={() => globe.zoomIn()} aria-label="Zoom in" title="Zoom in (+)">
		<ZoomIn size={18} />
	</button>
	<button class="icon-btn" onclick={() => (onreset ? onreset() : globe.home())} aria-label="Reset view" title="Reset view (R)">
		<LocateFixed size={18} />
	</button>
	<button
		class="icon-btn"
		onclick={toggleView}
		aria-label={settings.view === 'globe' ? 'Switch to flat map' : 'Switch to globe'}
		title="{settings.view === 'globe' ? 'Flat map' : 'Globe'} (G)"
	>
		{#if settings.view === 'globe'}<MapIcon size={18} />{:else}<Earth size={18} />{/if}
	</button>
</div>

<style>
	.tools {
		display: flex;
		gap: 2px;
	}
</style>
