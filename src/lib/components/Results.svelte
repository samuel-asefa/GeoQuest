<script>
	import { fly, fade, scale } from 'svelte/transition';
	import { cubicOut, backOut } from 'svelte/easing';
	import { Tween } from 'svelte/motion';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Target from '@lucide/svelte/icons/target';
	import Swords from '@lucide/svelte/icons/swords';
	import Share2 from '@lucide/svelte/icons/share-2';
	import House from '@lucide/svelte/icons/house';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { quiz } from '../game/quiz.svelte.js';
	import { MODES, describe } from '../game/modes.js';
	import { dailyNumber } from '../game/rng.js';
	import { data, toast } from '../state/app.svelte.js';
	import { settings } from '../state/settings.svelte.js';
	import { profile } from '../state/profile.svelte.js';
	import { globe } from '../geo/controller.js';
	import { num, pct, duration } from '../format.js';
	import { challengeLink, shareText, dailyText, appUrl } from '../share.js';
	import Flag from './Flag.svelte';

	/**
	 * @type {{
	 *   report: any,
	 *   onagain: () => void,
	 *   onpractice: (ids: string[]) => void,
	 *   onmenu: () => void
	 * }}
	 */
	let { report, onagain, onpractice, onmenu } = $props();

	const s = $derived(quiz.summary);
	const world = $derived(data.world);
	const title = $derived(
		s?.config.daily ? `Daily No. ${dailyNumber(s.config.daily)}` : (MODES[s?.config.mode]?.title ?? 'Results')
	);

	const shown = new Tween(0, { duration: 1300, easing: cubicOut });
	$effect(() => {
		shown.target = s?.score ?? 0;
	});

	const xpBar = new Tween(0, { duration: 1200, easing: cubicOut, delay: 400 });
	$effect(() => {
		if (!report) return;
		xpBar.set(report.before.level < report.after.level ? 1 : report.before.pct, { duration: 0 });
		xpBar.target = report.after.pct;
	});

	const gradeLine = $derived(
		{
			S: 'Flawless navigation.',
			A: 'Seriously well travelled.',
			B: 'Solid work, explorer.',
			C: 'Getting there.',
			D: 'Every expert started here.',
			'–': 'Nothing answered this time.'
		}[/** @type {'S'} */ (s?.grade ?? '–')]
	);

	const beatChallenge = $derived(!!s?.challenge && s.score > s.challenge.score);

	const results = $derived(
		(s?.results ?? []).map((/** @type {any} */ r) => ({ ...r, c: world?.byId.get(r.id) })).filter((/** @type {any} */ r) => r.c)
	);

	async function share() {
		if (!s) return;
		if (s.config.daily) {
			const entry = profile.daily.history[s.config.daily] ?? {
				score: s.score,
				grid: s.results.map((/** @type {any} */ r) => r.outcome),
				time: s.time,
				correct: s.correct
			};
			const res = await shareText(dailyText(s.config.daily, entry), appUrl());
			if (res === 'copied') toast({ title: 'Result copied', body: 'Paste it to your group chat.', tone: 'good', icon: Share2 });
			return;
		}
		const link = challengeLink(s.config, s.score, settings.name || 'A friend');
		const text = `I scored ${num(s.score)} on GeoQuest · ${MODES[s.config.mode].title} (${describe(s.config)}). Can you beat me?`;
		const res = await shareText(text, link);
		if (res === 'copied')
			toast({ title: 'Challenge link copied', body: 'Friends get the exact same questions.', tone: 'good', icon: Swords });
	}
</script>

{#if s}
	<div class="results glass-strong" in:fly={{ x: -30, duration: 450, easing: cubicOut }} out:fade={{ duration: 150 }}>
		<div class="scroll">
			<p class="kicker">{title} · {s.config.daily ? 'Mixed' : describe(s.config)}</p>

			<div class="hero">
				<div class="grade grade-{s.grade}" in:scale={{ start: 0.4, duration: 700, delay: 150, easing: backOut }}>
					{s.grade}
				</div>
				<div class="hero-text">
					<div class="score mono">{num(shown.current)}</div>
					<div class="line">{s.quit ? 'Finished early. ' : ''}{gradeLine}</div>
					{#if report?.newBest}
						<span class="ribbon gold" in:fly={{ y: 8, delay: 900 }}>
							<Trophy size={13} /> New best · was {num(report.prevBest.score)}
						</span>
					{:else if report?.firstRecord}
						<span class="ribbon" in:fly={{ y: 8, delay: 900 }}>First record set</span>
					{:else if report?.prevBest}
						<span class="ribbon">Best: {num(report.prevBest.score)}</span>
					{/if}
				</div>
			</div>

			{#if s.challenge}
				<div class="challenge" class:won={beatChallenge}>
					<Swords size={18} />
					{#if beatChallenge}
						You beat {s.challenge.by || 'your friend'}'s {num(s.challenge.score)}!
					{:else}
						{s.challenge.by || 'Your friend'} scored {num(s.challenge.score)}. {s.score === s.challenge.score
							? 'A dead heat!'
							: `${num(s.challenge.score - s.score)} short — run it back?`}
					{/if}
				</div>
			{/if}

			<div class="stats">
				<div><span class="kicker">Correct</span><b class="mono">{s.correct}/{s.answered}</b></div>
				<div><span class="kicker">First try</span><b class="mono">{pct(s.answered ? s.firstTry / s.answered : 0)}</b></div>
				<div><span class="kicker">Best streak</span><b class="mono">{s.bestStreak}</b></div>
				<div><span class="kicker">Time</span><b class="mono">{duration(s.time)}</b></div>
				<div><span class="kicker">Avg answer</span><b class="mono">{s.avgTime ? (s.avgTime / 1000).toFixed(1) + 's' : '—'}</b></div>
				<div><span class="kicker">Accuracy</span><b class="mono">{pct(s.accuracy)}</b></div>
			</div>

			{#if report}
				<div class="xp">
					<div class="xp-top">
						<span><b>Level {report.after.level}</b> · {report.after.title}</span>
						<span class="mono gain">+{num(report.xp)} XP</span>
					</div>
					<div class="xp-bar"><span style="width: {xpBar.current * 100}%"></span></div>
					{#if report.after.level > report.before.level}
						<p class="levelup" in:fly={{ y: 6, delay: 1200 }}>
							<Sparkles size={14} />
							{report.after.title !== report.before.title
								? `Level up! You're now a ${report.after.title}.`
								: `Level up! You reached level ${report.after.level}.`}
						</p>
					{/if}
				</div>
				{#if report.unlocked.length}
					<div class="unlocked">
						{#each report.unlocked as a, i (a.id)}
							{@const Icon = a.icon}
							<div class="badge" in:fly={{ y: 10, delay: 600 + i * 120 }}>
								<span class="badge-icon"><Icon size={16} /></span>
								<span><b>{a.title}</b><small>{a.desc}</small></span>
							</div>
						{/each}
					</div>
				{/if}
			{/if}

			{#if results.length}
				<div class="breakdown">
					<span class="kicker">Answers · tap to see on the map</span>
					<ul>
						{#each results as r, i (i)}
							<li>
								<button onclick={() => globe.flyToCountry(r.id, { fill: 0.4, maxK: 6 })}>
									<span class="dot r{r.outcome}"></span>
									{#if r.c.flag}<Flag code={r.c.a2} width={22} />{/if}
									<span class="nm">{r.c.name}</span>
									<span class="pts mono">{r.outcome ? `+${r.points}` : r.skipped ? 'skip' : '—'}</span>
								</button>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>

		<div class="actions">
			<button class="btn btn-primary" onclick={onagain}><RotateCcw size={16} /> Play again</button>
			{#if s.missed.length && !s.config.daily}
				<button class="btn btn-soft" onclick={() => onpractice(s.missed)}>
					<Target size={16} /> Practise {s.missed.length} missed
				</button>
			{/if}
			<button class="btn btn-soft" onclick={share}>
				{#if s.config.daily}<Share2 size={16} /> Share{:else}<Swords size={16} /> Challenge a friend{/if}
			</button>
			<button class="btn btn-ghost" onclick={onmenu}><House size={16} /> Menu</button>
		</div>
	</div>
{/if}

<style>
	.results {
		position: fixed;
		z-index: 30;
		top: 16px;
		left: 16px;
		bottom: 16px;
		width: min(460px, calc(100vw - 32px));
		border-radius: var(--radius-l);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.scroll {
		flex: 1;
		overflow-y: auto;
		padding: 24px 24px 12px;
	}

	.hero {
		display: flex;
		align-items: center;
		gap: 20px;
		margin: 16px 0 18px;
	}

	.grade {
		display: grid;
		place-items: center;
		width: 96px;
		height: 96px;
		flex: none;
		border-radius: 28px;
		font-family: var(--font-display);
		font-size: 60px;
		font-weight: 600;
		line-height: 1;
		color: var(--text);
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid var(--line-2);
	}

	.grade-S {
		color: var(--accent-ink);
		background: linear-gradient(160deg, #fff1c2, #f6c454 50%, #e9962d);
		border-color: transparent;
		box-shadow: 0 20px 50px -14px rgba(246, 196, 84, 0.75);
	}

	.grade-A {
		color: var(--r1);
		border-color: color-mix(in srgb, var(--r1) 50%, transparent);
		background: color-mix(in srgb, var(--r1) 12%, transparent);
	}

	.grade-B {
		color: var(--sky);
		border-color: rgba(124, 196, 255, 0.45);
		background: var(--sky-soft);
	}

	.grade-C {
		color: var(--r2);
	}

	.grade-D {
		color: var(--r3);
	}

	.score {
		font-size: 46px;
		font-weight: 650;
		letter-spacing: -0.03em;
		line-height: 1;
	}

	.line {
		margin-top: 6px;
		color: var(--text-2);
		font-size: 14.5px;
	}

	.ribbon {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 10px;
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--text-2);
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid var(--line);
	}

	.ribbon.gold {
		color: var(--accent-2);
		background: var(--accent-soft);
		border-color: rgba(246, 196, 84, 0.4);
	}

	.challenge {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		border-radius: 14px;
		margin-bottom: 16px;
		font-weight: 600;
		font-size: 14px;
		background: rgba(244, 63, 94, 0.1);
		border: 1px solid rgba(244, 63, 94, 0.3);
		color: #fecdd3;
	}

	.challenge.won {
		background: color-mix(in srgb, var(--r1) 12%, transparent);
		border-color: color-mix(in srgb, var(--r1) 40%, transparent);
		color: #bbf7d0;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1px;
		border-radius: 16px;
		overflow: hidden;
		background: var(--line);
		border: 1px solid var(--line);
	}

	.stats > div {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 12px 14px;
		background: rgba(12, 16, 28, 0.96);
	}

	.stats b {
		font-size: 19px;
		font-weight: 600;
	}

	.xp {
		margin-top: 18px;
		padding: 14px;
		border-radius: 16px;
		background: rgba(255, 255, 255, 0.03);
		border: 1px solid var(--line);
	}

	.xp-top {
		display: flex;
		justify-content: space-between;
		font-size: 13.5px;
		color: var(--text-2);
	}

	.xp-top b {
		color: var(--text);
	}

	.gain {
		color: var(--accent-2);
		font-weight: 600;
	}

	.xp-bar {
		margin-top: 10px;
		height: 8px;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.08);
		overflow: hidden;
	}

	.xp-bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f2b53c, #ffe29a);
		box-shadow: 0 0 14px rgba(246, 196, 84, 0.6);
	}

	.levelup {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 10px;
		font-size: 13px;
		font-weight: 600;
		color: var(--accent-2);
	}

	.unlocked {
		display: grid;
		gap: 8px;
		margin-top: 12px;
	}

	.badge {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		border-radius: 14px;
		background: linear-gradient(90deg, rgba(246, 196, 84, 0.12), rgba(246, 196, 84, 0.03));
		border: 1px solid rgba(246, 196, 84, 0.3);
	}

	.badge-icon {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 10px;
		background: rgba(246, 196, 84, 0.18);
		color: var(--accent-2);
		flex: none;
	}

	.badge b {
		display: block;
		font-size: 14px;
	}

	.badge small {
		display: block;
		font-size: 12.5px;
		color: var(--text-2);
	}

	.breakdown {
		margin-top: 20px;
	}

	ul {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}

	li button {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 7px 10px;
		border-radius: 10px;
		text-align: left;
		font-size: 14px;
		transition: background 0.15s;
	}

	li button:hover {
		background: rgba(255, 255, 255, 0.05);
	}

	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		flex: none;
	}

	.dot.r1 {
		background: var(--r1);
	}
	.dot.r2 {
		background: var(--r2);
	}
	.dot.r3 {
		background: var(--r3);
	}
	.dot.r0 {
		background: var(--r0);
	}

	.nm {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.pts {
		font-size: 12.5px;
		color: var(--text-2);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 14px 20px 18px;
		border-top: 1px solid var(--line);
	}

	.actions .btn-primary {
		flex: 1 1 100%;
		height: 48px;
	}

	.actions .btn-soft {
		flex: 1 1 auto;
	}

	@media (max-width: 760px) {
		.results {
			top: auto;
			left: 0;
			right: 0;
			bottom: 0;
			width: 100%;
			max-height: 74dvh;
			border-radius: var(--radius-l) var(--radius-l) 0 0;
			padding-bottom: var(--safe-bottom);
		}

		.grade {
			width: 76px;
			height: 76px;
			font-size: 46px;
			border-radius: 22px;
		}

		.score {
			font-size: 36px;
		}

		.stats {
			grid-template-columns: repeat(3, 1fr);
		}

		.stats > div {
			padding: 10px;
		}

		.stats b {
			font-size: 16px;
		}
	}
</style>
