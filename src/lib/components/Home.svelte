<script>
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Settings from '@lucide/svelte/icons/settings';
	import CircleHelp from '@lucide/svelte/icons/circle-question-mark';
	import Target from '@lucide/svelte/icons/target';
	import Timer from '@lucide/svelte/icons/timer';
	import Heart from '@lucide/svelte/icons/heart';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Compass from '@lucide/svelte/icons/compass';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Flame from '@lucide/svelte/icons/flame';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Play from '@lucide/svelte/icons/play';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Logo from './Logo.svelte';
	import { MODE_ICONS } from './icons.js';
	import { MODES, MODE_ORDER, REGIONS, RULES, LENGTHS, DURATIONS, buildPool, bestKey } from '../game/modes.js';
	import { todayKey, dailyNumber, msUntilTomorrow } from '../game/rng.js';
	import { app, data, view, toast } from '../state/app.svelte.js';
	import { settings } from '../state/settings.svelte.js';
	import { profile, levelInfo, topScore, masteredCount } from '../state/profile.svelte.js';
	import { globe } from '../geo/controller.js';
	import { num, countdown } from '../format.js';
	import { emojiGrid, dailyText, shareText, appUrl } from '../share.js';
	import { sfx } from '../audio/sfx.js';

	/**
	 * @type {{
	 *   onstart: (config: import('../game/quiz.svelte.js').QuizConfig) => void,
	 *   onexplore: (id?: string) => void,
	 *   onhl: (metric: 'pop' | 'area') => void
	 * }}
	 */
	let { onstart, onexplore, onhl } = $props();

	const RULE_ICONS = { classic: Target, timed: Timer, survival: Heart };

	const world = $derived(data.world);
	const level = $derived(levelInfo(profile.xp));
	const sovereignCount = $derived(world?.countries.filter((c) => c.sovereign).length ?? 197);

	// ------------------------------------------------------------ daily

	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const dayKey = $derived(todayKey(new Date(now)));
	const daily = $derived(profile.daily.history[dayKey]);
	const streakAlive = $derived(
		profile.daily.last === dayKey || profile.daily.last === todayKey(new Date(now - 864e5))
	);

	function startDaily() {
		onstart({
			mode: 'find',
			region: 'world',
			rules: 'classic',
			length: 10,
			duration: 60,
			territories: false,
			daily: dayKey
		});
	}

	async function shareDaily() {
		if (!daily) return;
		const res = await shareText(dailyText(dayKey, daily), appUrl());
		if (res === 'copied') toast({ title: 'Copied to clipboard', body: 'Paste it anywhere to show off.', tone: 'good', icon: Share2 });
	}

	// ------------------------------------------------------------ setup

	const defaults = { region: 'world', rules: 'classic', length: 10, duration: 60, territories: false };
	let opts = $state({ ...defaults });

	/** @param {string} id */
	function openSetup(id) {
		sfx.click();
		opts = { ...defaults, ...(settings.setup[id] ?? {}) };
		app.setup = id;
	}

	function closeSetup() {
		app.setup = null;
		globe.home();
	}

	const mode = $derived(app.setup ? MODES[app.setup] : null);
	const counts = $derived.by(() => {
		if (!world || !app.setup) return {};
		/** @type {Record<string, number>} */
		const out = {};
		for (const r of REGIONS) out[r.id] = buildPool(world.countries, { mode: app.setup, region: r.id, territories: opts.territories }).length;
		return out;
	});
	const pool = $derived(
		world && app.setup ? buildPool(world.countries, { mode: app.setup, region: opts.region, territories: opts.territories }) : []
	);
	const setupConfig = $derived(app.setup ? { mode: app.setup, ...opts } : null);
	const best = $derived.by(() => {
		if (!setupConfig) return null;
		const key = bestKey(setupConfig);
		return key ? profile.bests[key] : null;
	});

	// preview the region on the globe
	$effect(() => {
		if (!app.setup || !world || app.screen !== 'home') return;
		const ids = pool.map((c) => c.id);
		if (opts.region === 'world') globe.home();
		else globe.fit(ids, { fill: 0.82 });
	});

	function start() {
		if (!app.setup || !pool.length) return;
		settings.setup[app.setup] = { ...opts };
		const config = { mode: app.setup, ...opts };
		app.setup = null;
		onstart(config);
	}

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (app.panel || app.screen !== 'home') return;
		const tag = /** @type {HTMLElement} */ (e.target)?.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA') return;
		if (app.setup && e.key === 'Enter' && tag !== 'BUTTON') {
			e.preventDefault();
			start();
		}
		if (app.setup && e.key === 'Escape') closeSetup();
	}

	// ------------------------------------------------------------ globe

	const activeSet = $derived(app.setup ? new Set(pool.map((c) => c.id)) : null);
	// Only drive the globe while this is the active screen (it keeps running during its fade-out).
	const mine = $derived(app.screen === 'home');
	$effect(() => {
		if (!mine) return;
		view.style = app.setup
			? { active: activeSet, pickable: 'none', markers: 'active' }
			: { pickable: 'all', markers: 'none' };
	});
	$effect(() => {
		if (!mine) return;
		const mobile = app.vw < 760;
		view.insets = mobile
			? { top: 56, bottom: Math.round(app.vh * 0.5) }
			: { left: Math.min(620, Math.round(app.vw * 0.46)) };
	});
	$effect(() => {
		if (!mine) return;
		/** @param {string | null} id */
		const pick = (id) => {
			if (id && !app.setup) onexplore(id);
		};
		/** @param {string | null} id @param {{ x: number, y: number }} pt */
		const hover = (id, pt) => {
			app.tooltip = id && !app.setup ? { id, x: pt.x, y: pt.y, extra: 'Click to open in the Atlas' } : null;
		};
		view.onpick = pick;
		view.onhover = hover;
		return () => {
			if (view.onpick === pick) view.onpick = null;
			if (view.onhover === hover) view.onhover = null;
			app.tooltip = null;
		};
	});
</script>

<svelte:window {onkeydown} />

<div class="home" transition:fade={{ duration: 220 }}>
	<div class="scroll">
		{#if !mode}
			<div class="menu" in:fly={{ x: -24, duration: 380, easing: cubicOut }}>
				<header class="brand" style="--i: 0">
					<Logo size={34} />
					<span class="wordmark display">GeoQuest</span>
				</header>

				<section class="hero" style="--i: 1">
					<p class="kicker"><span class="live"></span> Geography, gamified</p>
					<h1 class="display">The world is your <em>quiz</em>.</h1>
					<p class="lede">
						Spin the globe and learn every country, capital and flag on Earth. Seven ways to play, a new
						challenge every day, and a map that remembers what you know.
					</p>
				</section>

				<section class="daily" class:done={!!daily} style="--i: 2">
					<div class="daily-top">
						<span class="daily-icon"><CalendarDays size={18} /></span>
						<div class="daily-title">
							<span class="kicker">Daily Challenge</span>
							<strong class="display">No. {dailyNumber(dayKey)}</strong>
						</div>
						{#if profile.daily.streak && streakAlive}
							<span class="streak-pill" title="Daily streak"><Flame size={14} /> {profile.daily.streak}</span>
						{/if}
					</div>
					{#if daily}
						<div class="daily-grid" aria-label="Today's results">
							{#each daily.grid as o, i}
								<span class="sq r{o}" style="--d: {i * 40}ms"></span>
							{/each}
						</div>
						<div class="daily-stats">
							<span><b class="mono">{daily.correct}/{daily.grid.length}</b> correct</span>
							<span><b class="mono">{num(daily.score)}</b> pts</span>
							<span class="faint">Next in <b class="mono">{countdown(msUntilTomorrow(new Date(now)))}</b></span>
						</div>
						<div class="daily-actions">
							<button class="btn btn-soft btn-sm" onclick={shareDaily}><Share2 size={15} /> Share result</button>
							<button class="btn btn-ghost btn-sm" onclick={startDaily}>Practice again</button>
						</div>
					{:else}
						<p class="muted daily-copy">
							Ten mixed questions — map, flags, capitals and shapes. The same set for everyone today.
						</p>
						<button class="btn btn-primary daily-cta" onclick={startDaily}>
							<Play size={16} fill="currentColor" /> Play today's challenge
						</button>
					{/if}
				</section>

				<section style="--i: 3">
					<div class="section-head">
						<h2 class="kicker">Game modes</h2>
					</div>
					<div class="modes">
						{#each MODE_ORDER as id, i (id)}
							{@const m = MODES[id]}
							{@const Icon = MODE_ICONS[/** @type {keyof typeof MODE_ICONS} */ (id)]}
							{@const top = topScore(id)}
							<button class="mode" style="--c: {m.color}; --j: {i}" onclick={() => openSetup(id)}>
								<span class="mode-row">
									<span class="mode-icon"><Icon size={19} /></span>
									<span class="tag">{m.tag}</span>
								</span>
								<span class="mode-title">{m.title}</span>
								<span class="mode-blurb">{m.blurb}</span>
								{#if top}
									<span class="mode-best mono"><Trophy size={12} /> {num(top)}</span>
								{/if}
							</button>
						{/each}
					</div>
				</section>

				<section style="--i: 4">
					<div class="section-head"><h2 class="kicker">More ways to play</h2></div>
					<div class="extras">
						<button class="extra" style="--c: #f472b6" onclick={() => onhl('pop')}>
							<span class="mode-icon"><TrendingUp size={19} /></span>
							<span class="extra-text">
								<span class="mode-title">Higher or Lower</span>
								<span class="mode-blurb">Which country has more people? Or more land? One wrong guess and it's over.</span>
							</span>
							{#if profile.hl.pop || profile.hl.area}
								<span class="mode-best mono"><Trophy size={12} /> {Math.max(profile.hl.pop, profile.hl.area)}</span>
							{/if}
							<ChevronRight size={18} class="chev" />
						</button>
						<button class="extra" style="--c: #5eead4" onclick={() => onexplore()}>
							<span class="mode-icon"><Compass size={19} /></span>
							<span class="extra-text">
								<span class="mode-title">The Atlas</span>
								<span class="mode-blurb">Explore freely. Search any country for its capital, languages, neighbours and more.</span>
							</span>
							<ChevronRight size={18} class="chev" />
						</button>
					</div>
				</section>

				<footer style="--i: 5">
					<p>
						{sovereignCount} countries · {profile.games} games played · {masteredCount()} mastered · works offline
					</p>
					<p class="faint">
						Boundaries: Natural Earth · Data: mledoze/countries · Flags: flag-icons. Disputed borders are shown as
						Natural Earth draws them.
					</p>
				</footer>
			</div>
		{:else}
			{@const Icon = MODE_ICONS[/** @type {keyof typeof MODE_ICONS} */ (mode.id)]}
			<div class="setup" style="--c: {mode.color}" in:fly={{ x: 24, duration: 340, easing: cubicOut }}>
				<button class="btn btn-ghost btn-sm back" onclick={closeSetup}>
					<ChevronLeft size={16} /> All modes
				</button>

				<div class="setup-head">
					<span class="mode-icon big"><Icon size={26} /></span>
					<div>
						<p class="kicker">{mode.tag} mode</p>
						<h2 class="display">{mode.title}</h2>
					</div>
				</div>
				<p class="lede">{mode.blurb}</p>

				<div class="field">
					<span class="kicker">Region</span>
					<div class="chips">
						{#each REGIONS as r (r.id)}
							<button
								class="chip"
								class:selected={opts.region === r.id}
								onclick={() => (opts.region = r.id)}
								disabled={!counts[r.id]}
							>
								{r.label} <span class="count">{counts[r.id] ?? 0}</span>
							</button>
						{/each}
					</div>
				</div>

				<div class="field">
					<span class="kicker">Rules</span>
					<div class="rules">
						{#each Object.values(RULES) as r (r.id)}
							{@const RIcon = RULE_ICONS[/** @type {keyof typeof RULE_ICONS} */ (r.id)]}
							<button
								class="rule"
								class:selected={opts.rules === r.id}
								onclick={() => (opts.rules = /** @type {any} */ (r.id))}
							>
								<RIcon size={18} />
								<span class="rule-title">{r.title}</span>
								<span class="rule-blurb">{r.blurb}</span>
							</button>
						{/each}
					</div>
				</div>

				{#if opts.rules === 'classic'}
					<div class="field" in:fade={{ duration: 160 }}>
						<span class="kicker">Questions</span>
						<div class="chips">
							{#each LENGTHS as n (n)}
								<button class="chip" class:selected={opts.length === n} onclick={() => (opts.length = n)}>
									{n ? n : `All ${pool.length}`}
								</button>
							{/each}
						</div>
					</div>
				{:else if opts.rules === 'timed'}
					<div class="field" in:fade={{ duration: 160 }}>
						<span class="kicker">Clock</span>
						<div class="chips">
							{#each DURATIONS as d (d)}
								<button class="chip" class:selected={opts.duration === d} onclick={() => (opts.duration = d)}>
									{d} seconds
								</button>
							{/each}
						</div>
					</div>
				{/if}

				<button
					class="toggle-row"
					role="switch"
					aria-checked={opts.territories}
					onclick={() => (opts.territories = !opts.territories)}
				>
					<span>
						<span class="t">Include territories</span>
						<span class="d">Greenland, Puerto Rico, Hong Kong and other places that aren't sovereign states.</span>
					</span>
					<span class="switch" class:on={opts.territories}></span>
				</button>

				<div class="start-row">
					<div class="best">
						{#if best}
							<span class="kicker">Your best</span>
							<strong class="mono">{num(best.score)}</strong>
						{:else}
							<span class="kicker">Your best</span>
							<strong class="faint">Not played yet</strong>
						{/if}
					</div>
					<button class="btn btn-primary btn-lg" onclick={start} disabled={!pool.length}>
						<Play size={17} fill="currentColor" /> Start
						<kbd class="enter">↵</kbd>
					</button>
				</div>
			</div>
		{/if}
	</div>
</div>

<div class="m-brand" transition:fade={{ duration: 200 }}>
	<Logo size={28} />
	<span class="wordmark display">GeoQuest</span>
</div>

<div class="topbar" transition:fade={{ duration: 200 }}>
	<button class="profile-chip glass" onclick={() => (app.panel = 'profile')} aria-label="Open your profile">
		<span class="lvl mono">{level.level}</span>
		<span class="who">
			<span class="who-title">{settings.name || level.title}</span>
			<span class="xpbar"><span style="width: {level.pct * 100}%"></span></span>
		</span>
	</button>
	<button class="icon-btn glass" onclick={() => (app.panel = 'help')} aria-label="How to play">
		<CircleHelp size={19} />
	</button>
	<button class="icon-btn glass" onclick={() => (app.panel = 'settings')} aria-label="Settings">
		<Settings size={19} />
	</button>
</div>

<style>
	.home {
		position: fixed;
		z-index: 10;
		top: 0;
		left: 0;
		bottom: 0;
		width: min(720px, 56vw);
		pointer-events: none;
		background: linear-gradient(
			90deg,
			rgba(5, 7, 13, 0.95) 0%,
			rgba(5, 7, 13, 0.88) 62%,
			rgba(5, 7, 13, 0.4) 86%,
			rgba(5, 7, 13, 0) 100%
		);
	}

	.scroll {
		pointer-events: auto;
		height: 100%;
		overflow-y: auto;
		width: min(620px, 46vw);
		padding: calc(28px + var(--safe-top)) 40px 40px 48px;
		scrollbar-width: thin;
		scrollbar-color: rgba(255, 255, 255, 0.08) transparent;
	}

	.menu > *,
	.setup > * {
		animation: rise 0.6s var(--ease-out) both;
		animation-delay: calc(var(--i, 0) * 70ms);
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 44px;
	}

	.wordmark {
		font-size: 22px;
		font-weight: 600;
		letter-spacing: -0.02em;
	}

	.hero h1 {
		font-size: clamp(44px, 5.2vw, 72px);
		line-height: 0.98;
		font-weight: 520;
		margin: 14px 0 18px;
		letter-spacing: -0.035em;
	}

	.hero em {
		font-style: italic;
		font-weight: 480;
		background: linear-gradient(100deg, #ffe7a8, #f6c454 45%, #f19a3e);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		padding-right: 0.06em;
	}

	.kicker .live {
		display: inline-block;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--r1);
		margin-right: 6px;
		box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.6);
		animation: live 2s infinite;
		vertical-align: 1px;
	}

	@keyframes live {
		70% {
			box-shadow: 0 0 0 7px rgba(52, 211, 153, 0);
		}
		100% {
			box-shadow: 0 0 0 0 rgba(52, 211, 153, 0);
		}
	}

	.lede {
		font-size: 16.5px;
		color: var(--text-2);
		max-width: 460px;
		line-height: 1.55;
	}

	section {
		margin-top: 34px;
	}

	.section-head {
		margin-bottom: 12px;
	}

	/* daily */
	.daily {
		position: relative;
		padding: 20px;
		border-radius: var(--radius-l);
		background:
			radial-gradient(120% 140% at 0% 0%, rgba(246, 196, 84, 0.16), transparent 55%),
			linear-gradient(180deg, rgba(24, 30, 50, 0.85), rgba(12, 16, 28, 0.9));
		border: 1px solid rgba(246, 196, 84, 0.28);
		box-shadow:
			0 24px 60px -30px rgba(246, 196, 84, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.06);
	}

	.daily.done {
		border-color: var(--line);
		background:
			radial-gradient(120% 140% at 0% 0%, rgba(52, 211, 153, 0.1), transparent 55%),
			linear-gradient(180deg, rgba(24, 30, 50, 0.85), rgba(12, 16, 28, 0.9));
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
	}

	.daily-top {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.daily-icon {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 12px;
		background: var(--accent-soft);
		color: var(--accent);
	}

	.daily-title {
		display: flex;
		flex-direction: column;
		flex: 1;
	}

	.daily-title strong {
		font-size: 22px;
		font-weight: 560;
		line-height: 1.1;
	}

	.streak-pill {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 10px;
		border-radius: 999px;
		font-weight: 700;
		font-size: 13px;
		color: #fdba74;
		background: rgba(251, 146, 60, 0.14);
		border: 1px solid rgba(251, 146, 60, 0.3);
	}

	.daily-copy {
		margin: 12px 0 16px;
		font-size: 14px;
	}

	.daily-cta {
		width: 100%;
		height: 48px;
	}

	.daily-grid {
		display: flex;
		gap: 6px;
		margin: 16px 0 12px;
	}

	.sq {
		flex: 1;
		aspect-ratio: 1;
		max-width: 34px;
		border-radius: 7px;
		animation: pop 0.4s var(--ease-spring) both;
		animation-delay: var(--d);
	}

	.sq.r1 {
		background: var(--r1);
	}
	.sq.r2 {
		background: var(--r2);
	}
	.sq.r3 {
		background: var(--r3);
	}
	.sq.r0 {
		background: var(--r0);
	}

	.daily-stats {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
		font-size: 13.5px;
		color: var(--text-2);
	}

	.daily-stats b {
		color: var(--text);
	}

	.daily-actions {
		display: flex;
		gap: 8px;
		margin-top: 14px;
	}

	/* mode cards */
	.modes {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.mode,
	.extra {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		text-align: left;
		padding: 16px;
		border-radius: var(--radius);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.02));
		border: 1px solid var(--line);
		transition:
			transform 0.25s var(--ease-out),
			border-color 0.25s,
			background 0.25s,
			box-shadow 0.25s;
		overflow: hidden;
		isolation: isolate;
	}

	.mode::before,
	.extra::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: radial-gradient(140% 100% at 0% 0%, color-mix(in srgb, var(--c) 18%, transparent), transparent 60%);
		opacity: 0;
		transition: opacity 0.3s;
	}

	.mode:hover,
	.extra:hover {
		transform: translateY(-2px);
		border-color: color-mix(in srgb, var(--c) 45%, transparent);
		box-shadow: 0 18px 40px -24px color-mix(in srgb, var(--c) 60%, transparent);
	}

	.mode:hover::before,
	.extra:hover::before {
		opacity: 1;
	}

	.mode:active,
	.extra:active {
		transform: translateY(0) scale(0.985);
	}

	.mode:nth-child(7) {
		grid-column: span 2;
	}

	.mode-row {
		display: flex;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 6px;
	}

	.mode-icon {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 11px;
		color: var(--c);
		background: color-mix(in srgb, var(--c) 14%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 24%, transparent);
		flex: none;
	}

	.mode-icon.big {
		width: 54px;
		height: 54px;
		border-radius: 15px;
	}

	.tag {
		font-size: 10.5px;
		font-weight: 650;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--text-3);
		padding: 3px 8px;
		border-radius: 999px;
		border: 1px solid var(--line);
	}

	.mode-title {
		font-weight: 650;
		font-size: 15.5px;
		letter-spacing: -0.01em;
	}

	.mode-blurb {
		font-size: 13px;
		color: var(--text-2);
		line-height: 1.45;
	}

	.mode-best {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-top: 4px;
		font-size: 12px;
		color: var(--accent-2);
	}

	.extras {
		display: grid;
		gap: 10px;
	}

	.extra {
		flex-direction: row;
		align-items: center;
		gap: 14px;
	}

	.extra-text {
		display: flex;
		flex-direction: column;
		gap: 3px;
		flex: 1;
	}

	.extra :global(.chev) {
		color: var(--text-3);
		flex: none;
		transition: transform 0.2s;
	}

	.extra:hover :global(.chev) {
		transform: translateX(3px);
		color: var(--text);
	}

	footer {
		margin-top: 36px;
		font-size: 12.5px;
		color: var(--text-2);
		display: grid;
		gap: 6px;
		line-height: 1.5;
	}

	/* setup */
	.back {
		margin-left: -10px;
		margin-bottom: 26px;
	}

	.setup-head {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-bottom: 14px;
	}

	.setup-head h2 {
		font-size: 40px;
		line-height: 1.05;
		font-weight: 540;
	}

	.field {
		margin-top: 26px;
		display: grid;
		gap: 10px;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip:disabled {
		opacity: 0.35;
		pointer-events: none;
	}

	.rules {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	.rule {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		text-align: left;
		padding: 14px;
		border-radius: 14px;
		border: 1px solid var(--line);
		background: rgba(255, 255, 255, 0.03);
		color: var(--text-2);
		transition: all 0.2s var(--ease-out);
	}

	.rule:hover {
		border-color: var(--line-2);
		color: var(--text);
	}

	.rule.selected {
		border-color: rgba(246, 196, 84, 0.55);
		background: var(--accent-soft);
		color: var(--accent-2);
		box-shadow: 0 0 0 3px rgba(246, 196, 84, 0.08);
	}

	.rule-title {
		font-weight: 650;
		color: var(--text);
		font-size: 14.5px;
	}

	.rule-blurb {
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--text-2);
	}

	.toggle-row {
		margin-top: 26px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 18px;
		width: 100%;
		text-align: left;
		padding: 14px 16px;
		border-radius: 14px;
		border: 1px solid var(--line);
		background: rgba(255, 255, 255, 0.025);
	}

	.toggle-row .t {
		display: block;
		font-weight: 600;
	}

	.toggle-row .d {
		display: block;
		font-size: 12.5px;
		color: var(--text-2);
		margin-top: 2px;
	}

	.start-row {
		margin-top: 30px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}

	.best {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.best strong {
		font-size: 20px;
	}

	.best strong.faint {
		font-size: 14px;
		font-weight: 500;
	}

	.enter {
		background: rgba(0, 0, 0, 0.14);
		border-color: rgba(0, 0, 0, 0.15);
		color: rgba(29, 20, 4, 0.7);
	}

	.m-brand {
		display: none;
	}

	/* top bar */
	.topbar {
		position: fixed;
		z-index: 20;
		top: calc(16px + var(--safe-top));
		right: 16px;
		display: flex;
		gap: 8px;
	}

	.topbar .icon-btn {
		border-radius: 14px;
		width: 44px;
		height: 44px;
		color: var(--text);
	}

	.profile-chip {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 44px;
		padding: 0 14px 0 6px;
		border-radius: 14px;
		transition: transform 0.2s var(--ease-out);
	}

	.profile-chip:hover {
		transform: translateY(-1px);
	}

	.lvl {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		font-weight: 700;
		font-size: 14px;
		color: var(--accent-ink);
		background: linear-gradient(180deg, #ffd977, #f2b53c);
	}

	.who {
		display: flex;
		flex-direction: column;
		gap: 5px;
		align-items: flex-start;
	}

	.who-title {
		font-weight: 600;
		font-size: 13px;
		max-width: 120px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.xpbar {
		width: 84px;
		height: 4px;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.1);
		overflow: hidden;
	}

	.xpbar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f2b53c, #ffe29a);
	}

	@media (max-width: 1100px) {
		.rules {
			grid-template-columns: 1fr;
		}
		.rule {
			display: grid;
			grid-template-columns: auto 1fr;
			column-gap: 10px;
			align-items: center;
		}
		.rule-blurb {
			grid-column: 2;
		}
	}

	@media (max-width: 760px) {
		.home {
			top: 46dvh;
			width: 100%;
			background: linear-gradient(180deg, rgba(5, 7, 13, 0) 0, rgba(5, 7, 13, 0.92) 70px, rgba(5, 7, 13, 0.97) 100%);
		}

		.scroll {
			width: 100%;
			padding: 48px var(--gutter) calc(32px + var(--safe-bottom));
		}

		.brand {
			display: none;
		}

		.hero h1 {
			font-size: 40px;
			margin-top: 8px;
		}

		.lede {
			font-size: 15px;
		}

		.modes {
			gap: 8px;
		}

		.mode {
			padding: 14px;
		}

		.mode-blurb {
			display: none;
		}

		.setup-head h2 {
			font-size: 30px;
		}

		.who {
			display: none;
		}

		.profile-chip {
			padding: 0 6px;
		}

		.topbar {
			right: 12px;
			top: calc(10px + var(--safe-top));
		}

		.m-brand {
			position: fixed;
			z-index: 20;
			top: calc(18px + var(--safe-top));
			left: 14px;
			display: flex;
			align-items: center;
			gap: 8px;
			pointer-events: none;
		}

		.m-brand .wordmark {
			font-size: 19px;
		}
	}
</style>
