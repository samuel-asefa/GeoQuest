<script>
	import { app, data } from '../state/app.svelte.js';
	import Flag from './Flag.svelte';

	const country = $derived(app.tooltip ? data.world?.byId.get(app.tooltip.id) : null);
	const flipX = $derived(app.tooltip ? app.tooltip.x > innerWidth - 240 : false);
</script>

{#if app.tooltip && country}
	<div
		class="tip glass-strong"
		class:flipx={flipX}
		style="transform: translate({app.tooltip.x}px, {app.tooltip.y}px)"
		aria-hidden="true"
	>
		{#if country.flag}<Flag code={country.a2} width={26} eager />{/if}
		<div>
			<div class="name">{country.name}</div>
			{#if app.tooltip.extra}<div class="extra">{app.tooltip.extra}</div>{/if}
		</div>
	</div>
{/if}

<style>
	.tip {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 50;
		pointer-events: none;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 12px 8px 9px;
		border-radius: 12px;
		margin: 16px 0 0 16px;
		white-space: nowrap;
		will-change: transform;
	}

	.tip.flipx {
		margin-left: -16px;
		translate: -100% 0;
	}

	.name {
		font-weight: 650;
		font-size: 14px;
	}

	.extra {
		font-size: 12px;
		color: var(--text-2);
	}
</style>
