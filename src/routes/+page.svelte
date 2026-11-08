<script>
	import { onMount } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import Swords from '@lucide/svelte/icons/swords';
	import Globe from '$lib/geo/Globe.svelte';
	import Home from '$lib/components/Home.svelte';
	import Play from '$lib/components/Play.svelte';
	import Explore from '$lib/components/Explore.svelte';
	import HigherLower from '$lib/components/HigherLower.svelte';
	import Profile from '$lib/components/Profile.svelte';
	import Settings from '$lib/components/Settings.svelte';
	import Help from '$lib/components/Help.svelte';
	import Toasts from '$lib/components/Toasts.svelte';
	import Confetti from '$lib/components/Confetti.svelte';
	import Tooltip from '$lib/components/Tooltip.svelte';
	import { loadWorld } from '$lib/data/world.js';
	import { app, data, view } from '$lib/state/app.svelte.js';
	import { settings, motion } from '$lib/state/settings.svelte.js';
	import { quiz } from '$lib/game/quiz.svelte.js';
	import { MODES, describe } from '$lib/game/modes.js';
	import { todayKey } from '$lib/game/rng.js';
	import { resultColors } from '$lib/geo/palette.js';
	import { globe } from '$lib/geo/controller.js';
	import { readChallenge, clearUrlParams } from '$lib/share.js';
	import { num } from '$lib/format.js';

	/** @type {Error | null} */
	let error = $state(null);

	async function boot() {
		error = null;
		try {
			data.world = await loadWorld();
		} catch (e) {
			error = /** @type {Error} */ (e);
		}
		document.getElementById('boot')?.remove();
	}

	onMount(() => {
		boot().then(() => {
			const params = new URLSearchParams(location.search);
			const ch = readChallenge();
			if (ch) app.challenge = ch;
			else if (params.has('daily')) startDaily();
			if (params.size) clearUrlParams();
		});
	});

	// answer colours + reduced motion as page-wide CSS hooks
	$effect(() => {
		const r = resultColors(settings.colorblind);
		const s = document.documentElement.style;
		s.setProperty('--r1', r[1]);
		s.setProperty('--r2', r[2]);
		s.setProperty('--r3', r[3]);
		s.setProperty('--r0', r[0]);
	});
	$effect(() => {
		document.documentElement.classList.toggle('reduce-motion', motion.reduced);
	});

	// ------------------------------------------------------------ navigation

	const DEFAULTS = { mode: 'find', region: 'world', rules: 'classic', length: 10, duration: 60, territories: false };

	/** @param {Partial<import('$lib/game/quiz.svelte.js').QuizConfig>} config */
	function start(config) {
		if (!data.world) return;
		app.panel = null;
		app.setup = null;
		app.tooltip = null;
		app.screen = 'play';
		quiz.start(/** @type {any} */ ({ ...DEFAULTS, ...config }), data.world);
	}

	function startDaily() {
		start({ daily: todayKey() });
	}

	/** @param {string[]} ids */
	function practice(ids) {
		start({ mode: 'find', region: 'world', rules: 'classic', length: 0, territories: true, ids });
	}

	/** @param {string} region */
	function quizRegion(region) {
		start({ mode: 'find', region, rules: 'classic', length: 10 });
	}

	function toMenu() {
		if (quiz.status !== 'idle') quiz.quit();
		app.screen = 'home';
		app.exploreId = null;
		app.tooltip = null;
		globe.home();
	}

	/** @param {string} [id] */
	function explore(id) {
		app.exploreId = id ?? null;
		app.tooltip = null;
		app.screen = 'explore';
	}

	/** @param {'pop' | 'area'} metric */
	function higherLower(metric) {
		app.hlMetric = metric;
		app.screen = 'hl';
	}

	function acceptChallenge() {
		const ch = app.challenge;
		if (!ch) return;
		app.challenge = null;
		start({
			mode: ch.m,
			region: ch.r,
			rules: /** @type {any} */ (ch.ru),
			length: ch.n,
			duration: ch.d,
			territories: ch.t,
			seed: ch.s,
			challenge: { score: ch.sc, by: ch.by }
		});
	}

	// ------------------------------------------------------------ global keys

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		const tag = /** @type {HTMLElement} */ (e.target)?.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
		if (app.panel || app.challenge || quiz.paused) return;
		const k = e.key;
		if (k === 'g' || k === 'G') settings.view = settings.view === 'globe' ? 'flat' : 'globe';
		else if (k === '+' || k === '=') globe.zoomIn();
		else if (k === '-' || k === '_') globe.zoomOut();
		else if (k === '?') app.panel = 'help';
		else if ((k === 'r' || k === 'R') && app.screen === 'home') globe.home();
		else if (app.screen !== 'hl' && k.startsWith('Arrow')) {
			e.preventDefault();
			const d = 18;
			globe.pan(k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0, k === 'ArrowUp' ? d : k === 'ArrowDown' ? -d : 0);
		}
	}

	const challengeMode = $derived(app.challenge ? MODES[app.challenge.m] : null);
</script>

<svelte:head>
	<title>GeoQuest — the world is your quiz</title>
</svelte:head>

<svelte:window bind:innerWidth={app.vw} bind:innerHeight={app.vh} {onkeydown} />

{#if data.world}
	<Globe
		world={data.world}
		style={view.style}
		insets={view.insets}
		mode={settings.view}
		autoRotate={app.screen === 'home' && !app.setup && settings.autoRotate}
		reducedMotion={motion.reduced}
		onpick={(id, pt) => view.onpick?.(id, pt)}
		onhover={(id, pt) => view.onhover?.(id, pt)}
	/>

	{#if app.screen === 'home'}
		<Home onstart={start} onexplore={explore} onhl={higherLower} />
	{:else if app.screen === 'play'}
		<Play onmenu={toMenu} onpractice={practice} />
	{:else if app.screen === 'explore'}
		<Explore onback={toMenu} onquiz={quizRegion} />
	{:else if app.screen === 'hl'}
		<HigherLower onback={toMenu} />
	{/if}
{:else if error}
	<div class="error" in:fade>
		<h1 class="display">The map didn't load</h1>
		<p class="muted">{error.message}</p>
		<button class="btn btn-primary" onclick={boot}>Try again</button>
	</div>
{/if}

<Tooltip />
<Toasts />
<Confetti />

{#if app.panel === 'settings'}
	<Settings onclose={() => (app.panel = null)} />
{:else if app.panel === 'profile'}
	<Profile onclose={() => (app.panel = null)} onpractice={practice} />
{:else if app.panel === 'help'}
	<Help onclose={() => (app.panel = null)} />
{/if}

{#if app.challenge && challengeMode && data.world}
	{@const ch = app.challenge}
	<div class="ch-backdrop" transition:fade={{ duration: 200 }}></div>
	<div class="challenge glass-strong" role="dialog" aria-modal="true" aria-labelledby="ch-title" transition:scale={{ start: 0.94, duration: 260 }}>
		<span class="ch-icon"><Swords size={26} /></span>
		<p class="kicker">You've been challenged</p>
		<h2 id="ch-title" class="display">{ch.by || 'A friend'} scored <span class="gold">{num(ch.sc)}</span></h2>
		<p class="muted">
			{challengeMode.title} · {describe({ mode: ch.m, region: ch.r, rules: ch.ru, length: ch.n, duration: ch.d })}. Same
			questions, same order. Can you beat it?
		</p>
		<div class="ch-actions">
			<!-- svelte-ignore a11y_autofocus -->
			<button class="btn btn-primary btn-lg" onclick={acceptChallenge} autofocus>Accept challenge</button>
			<button class="btn btn-ghost" onclick={() => (app.challenge = null)}>Maybe later</button>
		</div>
	</div>
{/if}

<div class="sr-only" aria-live="polite" aria-atomic="true">{app.announce}</div>

<style>
	.error {
		position: fixed;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		text-align: center;
		padding: 24px;
	}

	.error h1 {
		font-size: 34px;
	}

	.ch-backdrop {
		position: fixed;
		inset: 0;
		z-index: 44;
		background: rgba(3, 5, 12, 0.6);
		-webkit-backdrop-filter: blur(6px);
		backdrop-filter: blur(6px);
	}

	.challenge {
		position: fixed;
		z-index: 45;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		width: min(440px, calc(100vw - 28px));
		padding: 30px 28px 24px;
		border-radius: var(--radius-l);
		text-align: center;
	}

	.ch-icon {
		display: inline-grid;
		place-items: center;
		width: 60px;
		height: 60px;
		border-radius: 18px;
		margin-bottom: 14px;
		color: var(--accent-ink);
		background: linear-gradient(160deg, #fff1c2, #f6c454 55%, #e9962d);
		box-shadow: 0 16px 40px -12px rgba(246, 196, 84, 0.7);
	}

	.challenge h2 {
		font-size: 32px;
		line-height: 1.1;
		margin: 8px 0 10px;
	}

	.gold {
		color: var(--accent);
	}

	.ch-actions {
		display: grid;
		gap: 8px;
		margin-top: 22px;
	}
</style>
