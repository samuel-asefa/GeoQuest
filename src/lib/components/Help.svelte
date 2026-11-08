<script>
	import Sheet from './Sheet.svelte';
	import { MODES, MODE_ORDER, RULES } from '../game/modes.js';
	import { MODE_ICONS } from './icons.js';

	/** @type {{ onclose: () => void }} */
	let { onclose } = $props();

	const keys = [
		['H', 'Hint (twice for more help)'],
		['S', 'Skip question'],
		['Space', 'Next, after an answer'],
		['1 – 4', 'Pick an option'],
		['⌥ H / ⌥ S', 'Hint / skip while typing'],
		['Esc', 'Pause / close'],
		['G', 'Globe ↔ flat map'],
		['R', 'Reset the view'],
		['+ / −', 'Zoom'],
		['/', 'Search the Atlas'],
		['↑ / ↓', 'Higher / lower']
	];
</script>

<Sheet title="How to play" subtitle="Everything you need to become a human atlas." {onclose} width={500}>
	<section>
		<h3 class="kicker">Scoring</h3>
		<div class="scoring">
			<div><span class="sw r1"></span><b>First try</b> 100 pts</div>
			<div><span class="sw r2"></span><b>Second try</b> 60 pts</div>
			<div><span class="sw r3"></span><b>Third try</b> 30 pts</div>
			<div><span class="sw r0"></span><b>Missed</b> 0 pts</div>
		</div>
		<p class="muted">
			Answer within a second and a half for up to <b>+50</b> speed bonus. Every answer in a row adds <b>×0.1</b> to your
			streak multiplier, up to ×2. Hints cut the points for that question.
		</p>
	</section>

	<section>
		<h3 class="kicker">Modes</h3>
		<ul class="modes">
			{#each MODE_ORDER as id (id)}
				{@const m = MODES[id]}
				{@const Icon = MODE_ICONS[/** @type {keyof typeof MODE_ICONS} */ (id)]}
				<li>
					<span class="ico" style="--c: {m.color}"><Icon size={16} /></span>
					<span><b>{m.title}</b><small>{m.blurb}</small></span>
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3 class="kicker">Rules</h3>
		<ul class="modes">
			{#each Object.values(RULES) as r (r.id)}
				<li><span><b>{r.title}</b><small>{r.blurb}</small></span></li>
			{/each}
		</ul>
	</section>

	<section>
		<h3 class="kicker">Map</h3>
		<p class="muted">
			Drag to spin, scroll or pinch to zoom, double-click to dive in. Tiny countries like Vatican City and Tuvalu get a dot
			so you can still click them. Switch between the 3D globe and a flat map any time.
		</p>
	</section>

	<section>
		<h3 class="kicker">Keyboard</h3>
		<div class="keys">
			{#each keys as [k, label]}
				<div><kbd>{k}</kbd><span>{label}</span></div>
			{/each}
		</div>
	</section>

	<section>
		<h3 class="kicker">Daily & challenges</h3>
		<p class="muted">
			The Daily Challenge is ten mixed questions, the same for everyone each day. Keep your streak alive! After any game, tap
			<b>Challenge a friend</b> to send a link with the exact same questions and your score to beat.
		</p>
	</section>
</Sheet>

<style>
	section {
		margin-top: 22px;
	}

	section:first-child {
		margin-top: 4px;
	}

	h3 {
		margin-bottom: 10px;
	}

	p {
		font-size: 14px;
		line-height: 1.55;
	}

	p b {
		color: var(--text);
	}

	.scoring {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-bottom: 12px;
		font-size: 14px;
	}

	.scoring div {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--text-2);
	}

	.scoring b {
		color: var(--text);
	}

	.sw {
		width: 14px;
		height: 14px;
		border-radius: 5px;
	}

	.sw.r1 {
		background: var(--r1);
	}
	.sw.r2 {
		background: var(--r2);
	}
	.sw.r3 {
		background: var(--r3);
	}
	.sw.r0 {
		background: var(--r0);
	}

	.modes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}

	.modes li {
		display: flex;
		gap: 12px;
		align-items: flex-start;
	}

	.ico {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		flex: none;
		color: var(--c);
		background: color-mix(in srgb, var(--c) 14%, transparent);
	}

	.modes b {
		display: block;
		font-size: 14px;
	}

	.modes small {
		display: block;
		color: var(--text-2);
		font-size: 13px;
	}

	.keys {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px 16px;
	}

	.keys div {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13px;
		color: var(--text-2);
	}

	.keys kbd {
		min-width: 46px;
	}
</style>
