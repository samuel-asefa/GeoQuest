<script>
	import { onMount } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Play from '@lucide/svelte/icons/play';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Flag from '@lucide/svelte/icons/flag';
	import House from '@lucide/svelte/icons/house';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Hud from './Hud.svelte';
	import Prompt from './Prompt.svelte';
	import TypeAnswer from './TypeAnswer.svelte';
	import Choices from './Choices.svelte';
	import MapTools from './MapTools.svelte';
	import Results from './Results.svelte';
	import { quiz } from '../game/quiz.svelte.js';
	import { MODES } from '../game/modes.js';
	import { app, data, view, toast, celebrate, say } from '../state/app.svelte.js';
	import { settings } from '../state/settings.svelte.js';
	import { recordGame } from '../state/profile.svelte.js';
	import { globe } from '../geo/controller.js';
	import { resultColors, MAP } from '../geo/palette.js';
	import { sfx, buzz } from '../audio/sfx.js';

	/** @type {{ onmenu: () => void, onpractice: (ids: string[]) => void }} */
	let { onmenu, onpractice } = $props();

	const world = $derived(data.world);
	const mode = $derived(quiz.mode);
	const answer = $derived(mode?.answer);
	const colors = $derived(resultColors(settings.colorblind));

	/** @type {any} */
	let report = $state.raw(null);
	let confirmQuit = $state(false);

	// ------------------------------------------------------------ the countries in play

	const activeIds = $derived.by(() => {
		const cfg = quiz.config;
		if (!cfg || !world) return null;
		// For daily / practice games, don't give the answers away by dimming everything else.
		if (cfg.daily || cfg.ids)
			return new Set(world.countries.filter((c) => c.continent && (c.sovereign || cfg.territories)).map((c) => c.id));
		return new Set(quiz.pool.map((c) => c.id));
	});

	function homeView() {
		const cfg = quiz.config;
		if (!cfg) return;
		if (cfg.region === 'world' || cfg.daily || cfg.ids) globe.home();
		else globe.fit(quiz.pool.map((c) => c.id), { fill: 0.86 });
	}

	// ------------------------------------------------------------ globe style

	const style = $derived.by(() => {
		/** @type {Map<string, string>} */
		const fills = new Map();
		/** @type {Map<string, string>} */
		const labels = new Map();
		const names = settings.labels;
		for (const r of quiz.results) {
			fills.set(r.id, colors[/** @type {0|1|2|3} */ (r.outcome)]);
			if (names) {
				const c = world?.byId.get(r.id);
				if (c) labels.set(r.id, c.name);
			}
		}
		for (const id of quiz.wrong) fills.set(id, colors[0]);
		const q = quiz.q;
		let highlight = null;
		let highlightColor = null;
		if (q && quiz.status === 'playing' && (mode?.prompt === 'highlight' || mode?.prompt === 'country')) highlight = q.c.id;
		if (q && quiz.status === 'reveal' && quiz.feedback?.kind !== 'correct') {
			highlight = q.c.id;
			highlightColor = MAP.accent;
		}
		if (q && quiz.status === 'reveal') {
			const c = world?.byId.get(q.c.id);
			if (c) labels.set(c.id, c.name);
		}
		const done = quiz.status === 'done';
		return {
			fills,
			labels,
			active: activeIds,
			highlight: done ? null : highlight,
			highlightColor,
			pickable: done ? 'active' : answer === 'map' && quiz.status === 'playing' && !quiz.paused ? 'active' : 'none',
			markers: 'active'
		};
	});

	// Only drive the globe while this is the active screen (it keeps running during its fade-out).
	const mine = $derived(app.screen === 'play');
	$effect(() => {
		if (mine) view.style = /** @type {any} */ (style);
	});

	const resultIds = $derived(new Set(quiz.results.map((r) => r.id)));

	$effect(() => {
		if (!mine) return;
		const mobile = app.vw < 760;
		const done = quiz.status === 'done';
		const bottom = done ? 0 : answer === 'choice' ? (mobile ? 200 : 230) : answer?.startsWith('type') ? 170 : 90;
		const big = mode?.prompt === 'flag' || mode?.prompt === 'shape';
		const top = mobile ? (big ? 250 : 170) : big ? 290 : app.vw < 1100 ? 210 : 130;
		view.insets = done
			? mobile
				? { top: 40, bottom: Math.round(app.vh * 0.7) }
				: { left: 480 }
			: { top, bottom };
	});

	$effect(() => {
		if (!mine) return;
		/** @param {string | null} id */
		const pick = (id) => {
			if (quiz.status === 'done') {
				if (id && resultIds.has(id)) globe.flyToCountry(id, { fill: 0.4, maxK: 6 });
				return;
			}
			if (id && quiz.mode?.answer === 'map') quiz.answer(id);
		};
		/** @param {string | null} id @param {{ x: number, y: number }} pt */
		const hover = (id, pt) => {
			const revealed = quiz.status === 'reveal' && id === quiz.q?.c.id;
			app.tooltip = id && (resultIds.has(id) || revealed || quiz.status === 'done') ? { id, x: pt.x, y: pt.y } : null;
		};
		view.onpick = pick;
		view.onhover = hover;
		return () => {
			if (view.onpick === pick) view.onpick = null;
			if (view.onhover === hover) view.onhover = null;
			app.tooltip = null;
		};
	});

	// ------------------------------------------------------------ reactions to the game

	let flewAway = false;

	onMount(() => {
		const offs = [
			quiz.on('start', () => {
				report = null;
				confirmQuit = false;
				flewAway = false;
				sfx.start();
				homeView();
			}),
			quiz.on('question', (/** @type {any} */ q) => {
				const m = MODES[q.mode];
				if (m.prompt === 'highlight' || m.prompt === 'country') {
					globe.flyToCountry(q.c.id, { fill: 0.3, maxK: 6 });
					flewAway = true;
				} else if (flewAway) {
					homeView();
					flewAway = false;
				}
				say(promptText(q));
			}),
			quiz.on('correct', (/** @type {any} */ fb) => {
				sfx.correct(fb.streak);
				buzz(12);
				const q = quiz.q;
				if (!q) return;
				globe.pulse(q.c.id, colors[/** @type {1|2|3} */ (fb.attempt)], { size: 50 });
				if (fb.streak > 0 && fb.streak % 5 === 0) {
					setTimeout(() => sfx.streak(), 180);
					toast({ title: `${fb.streak} in a row!`, body: `Streak bonus ×${fb.mult.toFixed(1)}`, tone: 'gold' }, 2200);
				}
				if (MODES[q.mode].answer === 'choice') {
					globe.flyToCountry(q.c.id, { fill: 0.4, maxK: 5 });
					flewAway = true;
				}
				say(`Correct, ${q.c.name}. Plus ${fb.points} points.`);
			}),
			quiz.on('wrong', (/** @type {any} */ fb) => {
				sfx.wrong();
				buzz([25, 40, 25]);
				if (fb.id) globe.pulse(fb.id, colors[0], { size: 36 });
				const name = fb.id ? world?.byId.get(fb.id)?.name : null;
				say(`${name ? `That's ${name}.` : 'Not quite.'} ${fb.attemptsLeft} tries left.`);
			}),
			quiz.on('miss', () => {
				sfx.miss();
				buzz(60);
				const q = quiz.q;
				if (!q) return;
				globe.flyToCountry(q.c.id, { fill: 0.38, maxK: 6 }).then(() => globe.pulse(q.c.id, MAP.accent, { size: 60 }));
				flewAway = true;
				say(`The answer was ${q.c.name}.`);
			}),
			quiz.on('hint', (/** @type {any} */ h) => {
				sfx.hint();
				const q = h.q;
				if (h.mode.answer !== 'map' || !world) return;
				if (h.level === 1) {
					const ids = world.countries.filter((c) => c.subregion === q.c.subregion && c.continent).map((c) => c.id);
					globe.fit(ids, { fill: 0.9, maxK: 7 });
				} else {
					globe.flash(q.c.id, MAP.accent, 1700);
					globe.pulse(q.c.id, MAP.accent, { size: 70, duration: 1400 });
				}
			}),
			quiz.on('finish', (/** @type {any} */ s) => {
				report = recordGame(s);
				const great = s.grade === 'S' || s.grade === 'A' || report.newBest || (s.challenge && s.score > s.challenge.score);
				sfx.finish(great && s.answered > 0);
				if (great && s.answered > 0) setTimeout(() => celebrate(), 350);
				report.unlocked.forEach((/** @type {any} */ a, /** @type {number} */ i) =>
					setTimeout(() => {
						sfx.unlock();
						toast({ title: a.title, body: a.desc, icon: a.icon, tone: 'gold' }, 5200);
					}, 1100 + i * 700)
				);
				setTimeout(() => homeView(), 250);
				say(`Game over. ${s.correct} of ${s.answered} correct. Score ${s.score}.`);
			})
		];
		return () => offs.forEach((off) => off());
	});

	/** @param {any} q */
	function promptText(q) {
		const m = MODES[q.mode];
		switch (m.prompt) {
			case 'name':
				return `Find ${q.c.name}.`;
			case 'capital':
				return `Find the country whose capital is ${q.c.capital[0]}.`;
			case 'flag':
				return 'Identify the country of this flag.';
			case 'highlight':
				return 'Name the highlighted country.';
			case 'country':
				return `What is the capital of ${q.c.name}?`;
			default:
				return 'Which country is this?';
		}
	}

	// ------------------------------------------------------------ timed-mode ticks

	let lastTick = 0;
	$effect(() => {
		if (quiz.config?.rules !== 'timed' || quiz.status === 'done') return;
		const s = Math.ceil(quiz.timeLeft / 1000);
		if (s <= 5 && s > 0 && s !== lastTick) {
			lastTick = s;
			sfx.tick();
		}
	});

	// ------------------------------------------------------------ keyboard

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (app.panel || app.screen !== 'play') return;
		const tag = /** @type {HTMLElement} */ (e.target)?.tagName;
		const typing = tag === 'INPUT' || tag === 'TEXTAREA';
		if (e.key === 'Escape') {
			e.preventDefault();
			if (quiz.status === 'done') return;
			if (quiz.paused) resume();
			else quiz.pause();
			return;
		}
		if (quiz.paused || quiz.status === 'done' || quiz.status === 'idle') return;
		if (typing) {
			if (e.altKey && e.code === 'KeyH') {
				e.preventDefault();
				quiz.hint();
			} else if (e.altKey && e.code === 'KeyS') {
				e.preventDefault();
				quiz.skip();
			} else if (e.key === 'Enter' && quiz.status === 'reveal') {
				e.preventDefault();
				quiz.next();
			}
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const k = e.key.toLowerCase();
		if ((e.key === ' ' || e.key === 'Enter') && quiz.status === 'reveal') {
			e.preventDefault();
			quiz.next();
		} else if (k === 'h') quiz.hint();
		else if (k === 's') quiz.skip();
		else if (k === 'r') homeView();
		else if (/^[1-4]$/.test(e.key) && quiz.q?.choices) {
			const c = quiz.q.choices[Number(e.key) - 1];
			if (c && !quiz.removed.includes(c.id)) quiz.answer(c.id);
		}
	}

	function resume() {
		confirmQuit = false;
		quiz.resume();
	}

	function quitToMenu() {
		quiz.quit();
		onmenu();
	}

	const hintsLeft = $derived(mode ? (mode.answer === 'choice' ? 1 : 2) - quiz.hints : 0);
	const hintLabel = $derived(mode?.answer === 'choice' ? '50 : 50' : quiz.hints ? 'More help' : 'Hint');
</script>

<svelte:window {onkeydown} />

{#if quiz.status !== 'done'}
	<Hud onpause={() => quiz.pause()} />
	<Prompt />
	{#if answer?.startsWith('type')}<TypeAnswer />{/if}
	{#if answer === 'choice'}<Choices />{/if}

	<div class="dock glass" transition:fade={{ duration: 200 }}>
		<button class="tool" onclick={() => quiz.hint()} disabled={quiz.status !== 'playing' || hintsLeft <= 0}>
			<Lightbulb size={17} />
			<span>{hintLabel}</span>
			<kbd>{answer?.startsWith('type') ? '⌥H' : 'H'}</kbd>
		</button>
		{#if quiz.status === 'reveal'}
			<button class="tool next" onclick={() => quiz.next()}>
				<span>Next</span>
				<ArrowRight size={17} />
				<kbd>{answer?.startsWith('type') ? '↵' : '␣'}</kbd>
			</button>
		{:else}
			<button class="tool" onclick={() => quiz.skip()} disabled={quiz.status !== 'playing'}>
				<SkipForward size={17} />
				<span>Skip</span>
				<kbd>{answer?.startsWith('type') ? '⌥S' : 'S'}</kbd>
			</button>
		{/if}
		<span class="sep"></span>
		<MapTools onreset={homeView} />
		<button
			class="icon-btn"
			onclick={() => (settings.sound = !settings.sound)}
			aria-label={settings.sound ? 'Mute sounds' : 'Unmute sounds'}
		>
			{#if settings.sound}<Volume2 size={18} />{:else}<VolumeX size={18} />{/if}
		</button>
	</div>
{:else}
	<Results
		{report}
		onagain={() => quiz.restart()}
		onpractice={(ids) => onpractice(ids)}
		onmenu={() => {
			quiz.quit();
			onmenu();
		}}
	/>
{/if}

{#if quiz.paused}
	<div class="pause-backdrop" transition:fade={{ duration: 180 }}></div>
	<div class="pause glass-strong" role="dialog" aria-modal="true" aria-label="Paused" transition:scale={{ start: 0.94, duration: 220 }}>
		{#if !confirmQuit}
			<p class="kicker">Paused</p>
			<h2 class="display">Take a breather</h2>
			<p class="muted">The clock is stopped. Press <kbd>Esc</kbd> to jump back in.</p>
			<div class="pause-actions">
				<!-- svelte-ignore a11y_autofocus -->
				<button class="btn btn-primary btn-lg" onclick={resume} autofocus><Play size={17} fill="currentColor" /> Resume</button>
				<button class="btn btn-soft" onclick={() => quiz.restart()}><RotateCcw size={16} /> Restart</button>
				{#if quiz.results.length}
					<button class="btn btn-soft" onclick={() => quiz.finishEarly()}><Trophy size={16} /> Finish & see results</button>
				{/if}
				<button class="btn btn-ghost" onclick={() => (quiz.results.length ? (confirmQuit = true) : quitToMenu())}>
					<House size={16} /> Quit to menu
				</button>
			</div>
		{:else}
			<p class="kicker">Quit game</p>
			<h2 class="display">Leave this game?</h2>
			<p class="muted">Your answers still count toward mastery, but this score won't be saved.</p>
			<div class="pause-actions">
				<button class="btn btn-soft btn-lg" onclick={() => (confirmQuit = false)}>Keep playing</button>
				<button class="btn btn-ghost" onclick={quitToMenu}><Flag size={16} /> Quit anyway</button>
			</div>
		{/if}
	</div>
{/if}

<style>
	.dock {
		position: fixed;
		z-index: 12;
		left: 50%;
		bottom: calc(16px + var(--safe-bottom));
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 6px;
		border-radius: 18px;
	}

	.tool {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 12px;
		border-radius: 12px;
		font-weight: 600;
		font-size: 14px;
		color: var(--text);
		transition:
			background 0.15s,
			opacity 0.15s;
	}

	.tool:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.08);
	}

	.tool:disabled {
		opacity: 0.35;
	}

	.tool.next {
		color: var(--accent-ink);
		background: linear-gradient(180deg, #ffd977, #f2b53c);
	}

	.tool.next kbd {
		background: rgba(0, 0, 0, 0.12);
		color: rgba(29, 20, 4, 0.7);
		border-color: rgba(0, 0, 0, 0.15);
	}

	.sep {
		width: 1px;
		height: 26px;
		background: var(--line-2);
		margin: 0 4px;
	}

	.pause-backdrop {
		position: fixed;
		inset: 0;
		z-index: 35;
		background: rgba(3, 5, 12, 0.6);
		-webkit-backdrop-filter: blur(6px);
		backdrop-filter: blur(6px);
	}

	.pause {
		position: fixed;
		z-index: 36;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		width: min(400px, calc(100vw - 28px));
		padding: 28px;
		border-radius: var(--radius-l);
		text-align: center;
	}

	.pause h2 {
		font-size: 30px;
		margin: 8px 0 8px;
	}

	.pause-actions {
		display: grid;
		gap: 8px;
		margin-top: 22px;
	}

	@media (max-width: 760px) {
		.dock {
			bottom: calc(10px + var(--safe-bottom));
			max-width: calc(100vw - 16px);
		}

		.tool span,
		.tool kbd {
			display: none;
		}

		.tool {
			padding: 0 11px;
		}
	}
</style>
