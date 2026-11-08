<script>
	import { base } from '$app/paths';

	/** @type {{ code: string, alt?: string, width?: number, class?: string, eager?: boolean }} */
	let { code, alt = '', width = 40, class: cls = '', eager = false } = $props();
	let loaded = $state(false);

	$effect(() => {
		code;
		loaded = false;
	});
</script>

<span class="flag {cls}" class:loaded style="--w: {width}px">
	<img
		src="{base}/flags/{code}.svg"
		{alt}
		width={width}
		height={Math.round((width * 3) / 4)}
		loading={eager ? 'eager' : 'lazy'}
		decoding="async"
		draggable="false"
		onload={() => (loaded = true)}
	/>
</span>

<style>
	.flag {
		position: relative;
		display: inline-block;
		width: var(--w);
		aspect-ratio: 4 / 3;
		border-radius: calc(var(--w) * 0.08 + 2px);
		overflow: hidden;
		flex: none;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04));
		background-size: 200% 100%;
		animation: shimmer 1.4s linear infinite;
		box-shadow:
			0 4px 14px -6px rgba(0, 0, 0, 0.6),
			0 0 0 1px rgba(255, 255, 255, 0.08);
	}

	.flag.loaded {
		animation: none;
		background: none;
	}

	.flag::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.16), transparent 45%, rgba(0, 0, 0, 0.12));
		pointer-events: none;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity 0.25s;
	}

	.loaded img {
		opacity: 1;
	}
</style>
