<script>
	import { geoOrthographic, geoPath } from 'd3-geo';

	/** @type {{ feature: any, country: import('../data/world.js').Country, width?: number, height?: number, color?: string }} */
	let { feature, country, width = 220, height = 150, color = 'var(--accent)' } = $props();

	/** Keep only the polygons inside the main body so far-flung islands don't shrink the outline. */
	function framed(f, c) {
		if (!c?.bbox || f.geometry.type !== 'MultiPolygon') return f;
		const [[w, s], [e, n]] = c.bbox;
		const padLon = Math.max(2, (e - w) * 0.15);
		const padLat = Math.max(2, (n - s) * 0.15);
		const inside = (/** @type {number[]} */ [x, y]) => {
			if (y < s - padLat || y > n + padLat) return false;
			return w <= e ? x >= w - padLon && x <= e + padLon : x >= w - padLon || x <= e + padLon;
		};
		const polys = f.geometry.coordinates.filter((/** @type {any} */ poly) => inside(poly[0][0]));
		return polys.length ? { ...f, geometry: { type: 'MultiPolygon', coordinates: polys } } : f;
	}

	const d = $derived.by(() => {
		if (!feature) return '';
		const f = framed(feature, country);
		const [lon, lat] = country.label;
		const proj = geoOrthographic()
			.rotate([-lon, -lat])
			.fitExtent(
				[
					[10, 10],
					[width - 10, height - 10]
				],
				f
			);
		return geoPath(proj)(f) ?? '';
	});
</script>

<svg viewBox="0 0 {width} {height}" {width} {height} class="shape" role="img" aria-label="Country outline">
	<defs>
		<filter id="shape-glow" x="-20%" y="-20%" width="140%" height="140%">
			<feGaussianBlur stdDeviation="5" result="b" />
			<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
		</filter>
		<linearGradient id="shape-fill" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#ffe29a" />
			<stop offset="1" stop-color="#f0b03c" />
		</linearGradient>
	</defs>
	{#key d}
		<path {d} fill="url(#shape-fill)" stroke={color} stroke-width="1" filter="url(#shape-glow)" class="outline" />
	{/key}
</svg>

<style>
	.shape {
		display: block;
		max-width: 100%;
		height: auto;
		overflow: visible;
	}

	.outline {
		animation: draw-in 0.6s var(--ease-out) both;
		transform-origin: center;
		transform-box: fill-box;
	}

	@keyframes draw-in {
		from {
			opacity: 0;
			transform: scale(0.85) rotate(-4deg);
		}
	}
</style>
