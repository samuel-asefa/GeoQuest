<script>
	/** @type {{ size?: number }} */
	let { size = 36 } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" class="logo">
	<defs>
		<radialGradient id="logo-sea" cx="36%" cy="30%" r="80%">
			<stop offset="0" stop-color="#2a63ad" />
			<stop offset="0.6" stop-color="#0d2a55" />
			<stop offset="1" stop-color="#061331" />
		</radialGradient>
		<linearGradient id="logo-gold" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#ffe29a" />
			<stop offset="1" stop-color="#f0ae35" />
		</linearGradient>
	</defs>
	<circle cx="32" cy="32" r="22" fill="url(#logo-sea)" />
	<g fill="none" stroke="url(#logo-gold)" stroke-linecap="round">
		<circle cx="32" cy="32" r="22" stroke-width="2.6" />
		<ellipse cx="32" cy="32" rx="9.5" ry="22" stroke-width="1.8" opacity="0.85" />
		<path d="M10.6 26.5h42.8M10.6 37.5h42.8" stroke-width="1.8" opacity="0.85" />
		<path d="M5 41.5c8 10 41 4 54-19" stroke-width="2.4" />
	</g>
	<circle cx="56" cy="19" r="4" fill="url(#logo-gold)" />
</svg>

<style>
	.logo {
		display: block;
		flex: none;
		filter: drop-shadow(0 4px 14px rgba(246, 196, 84, 0.25));
	}
</style>
