<script>
	import { onMount } from 'svelte';
	import { fly, fade, scale } from 'svelte/transition';
	import { cubicOut, backOut } from 'svelte/easing';
	import { Tween } from 'svelte/motion';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Flame from '@lucide/svelte/icons/flame';
	import Users from '@lucide/svelte/icons/users';
	import Ruler from '@lucide/svelte/icons/ruler';
	import Flag from './Flag.svelte';
	import MapTools from './MapTools.svelte';
	import { hl, METRICS } from '../game/higherlower.svelte.js';
	import { app, data, view, toast, celebrate } from '../state/app.svelte.js';
	import { profile, recordHigherLower } from '../state/profile.svelte.js';
	import { globe } from '../geo/controller.js';
	import { MAP } from '../geo/palette.js';
	import { num } from '../format.js';
	import { sfx, buzz } from '../audio/sfx.js';

	/** @type {{ onback: () => void }} */
	let { onback } = $props();

	const world = $derived(data.world);
	const metric = $derived(METRICS[hl.metric]);
	let best = $state(0);
	let newBest = $state(false);

	const revealed = new Tween(0, { duration: 1000, easing: cubicOut });

	function start(/** @type {'pop' | 'area'} */ m = hl.metric) {
		if (!world) return;
		hl.start(world.countries, m);
		best = profile.hl[m];
		newBest = false;
		revealed.set(0, { duration: 0 });
		frame();
	}

	function frame() {
		if (hl.left && hl.right) globe.fit([hl.left.id, hl.right.id], { fill: 0.7, maxK: 5 });
	}

	onMount(() => {
		hl.onAdvance = () => {
			revealed.set(0, { duration: 0 });
			frame();
		};
		start(app.hlMetric);
		return () => {
			hl.onAdvance = null;
			hl.stop();
		};
	});

	/** @param {'higher' | 'lower'} dir */
	function guess(dir) {
		if (hl.status !== 'guess' || !hl.right) return;
		const ok = hl.guess(dir);
		revealed.target = hl.value(hl.right);
		if (ok) {
			sfx.correct(hl.streak);
			buzz(12);
			globe.pulse(hl.right.id, '#34d399', { size: 50 });
		} else {
			sfx.miss();
			buzz(60);
			setTimeout(() => {
				const res = recordHigherLower(hl.metric, hl.streak);
				newBest = hl.streak > res.prev && hl.streak > 0;
				if (newBest) {
					celebrate();
					sfx.finish(true);
				}
				for (const a of res.unlocked) toast({ title: a.title, body: a.desc, icon: a.icon, tone: 'gold' }, 5000);
			}, 1900);
		}
	}

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (app.panel || app.screen !== 'hl') return;
		if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'h') {
			e.preventDefault();
			guess('higher');
		} else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'l') {
			e.preventDefault();
			guess('lower');
		} else if (e.key === 'Escape') onback();
		else if (e.key === 'Enter' && hl.status === 'over') start();
	}

	/** @param {number} v */
	const fmt = (v) => (hl.metric === 'pop' ? num(v) : `${num(v)}`);

	// Only drive the globe while this is the active screen (it keeps running during its fade-out).
	const mine = $derived(app.screen === 'hl');
	$effect(() => {
		if (!mine) return;
		view.style = {
			secondary: hl.left ? new Set([hl.left.id]) : null,
			secondaryColor: MAP.sky,
			highlight: hl.right?.id ?? null,
			highlightColor: hl.status === 'reveal' || hl.status === 'over' ? (hl.correct ? '#34d399' : '#f43f5e') : MAP.accent,
			pickable: 'none',
			markers: 'none',
			labels: null
		};
	});

	$effect(() => {
		if (!mine) return;
		view.insets = app.vw < 760 ? { top: 70, bottom: Math.round(app.vh * 0.5) } : { top: 80, bottom: 300 };
	});
</script>

<svelte:window {onkeydown} />

<div class="bar" transition:fade={{ duration: 200 }}>
	<button class="back glass" onclick={onback}>
		<ChevronLeft size={18} />
		<span class="display">Higher or Lower</span>
	</button>
	<div class="metric glass" role="radiogroup" aria-label="Compare by">
		<button class:on={hl.metric === 'pop'} role="radio" aria-checked={hl.metric === 'pop'} onclick={() => start('pop')}>
			<Users size={15} /> Population
		</button>
		<button class:on={hl.metric === 'area'} role="radio" aria-checked={hl.metric === 'area'} onclick={() => start('area')}>
			<Ruler size={15} /> Area
		</button>
	</div>
	<div class="streak glass">
		<span><Flame size={16} fill="currentColor" /> <b class="mono">{hl.streak}</b></span>
		<span class="faint"><Trophy size={14} /> <b class="mono">{Math.max(best, hl.streak)}</b></span>
	</div>
</div>

{#if hl.left && hl.right}
	<div class="stage">
		{#key hl.left.id}
			<div class="card glass-strong left" in:fly={{ x: -40, duration: 420, easing: cubicOut }}>
				<Flag code={hl.left.a2} width={84} eager />
				<div class="info">
					<span class="kicker">{hl.left.continent}</span>
					<h3 class="display">{hl.left.name}</h3>
					<div class="value mono">{fmt(hl.value(hl.left))} <small>{metric.unit}</small></div>
				</div>
			</div>
		{/key}

		<div class="vs display">vs</div>

		{#key hl.right.id}
			<div
				class="card glass-strong right"
				class:good={hl.status !== 'guess' && hl.correct}
				class:bad={hl.status !== 'guess' && hl.correct === false}
				in:fly={{ x: 40, duration: 420, easing: cubicOut }}
			>
				<Flag code={hl.right.a2} width={84} eager />
				<div class="info">
					<span class="kicker">{hl.right.continent}</span>
					<h3 class="display">{hl.right.name}</h3>
					{#if hl.status === 'guess'}
						<p class="ask">has {metric.question} than {hl.left.name}?</p>
					{:else}
						<div class="value mono" in:fade={{ duration: 150 }}>
							{fmt(revealed.current)} <small>{metric.unit}</small>
							{#if hl.correct}
								<span class="mark ok" in:scale={{ start: 0.4, duration: 400, easing: backOut, delay: 900 }}><Check size={16} strokeWidth={3} /></span>
							{:else}
								<span class="mark no" in:scale={{ start: 0.4, duration: 400, easing: backOut, delay: 900 }}><X size={16} strokeWidth={3} /></span>
							{/if}
						</div>
					{/if}
				</div>
				{#if hl.status === 'guess'}
					<div class="buttons">
						<button class="btn btn-primary" onclick={() => guess('higher')}><ArrowUp size={17} /> Higher <kbd>↑</kbd></button>
						<button class="btn btn-soft" onclick={() => guess('lower')}><ArrowDown size={17} /> Lower <kbd>↓</kbd></button>
					</div>
				{/if}
			</div>
		{/key}
	</div>
{/if}

{#if hl.status === 'over'}
	<div class="over-backdrop" transition:fade={{ duration: 200 }}></div>
	<div class="over glass-strong" transition:scale={{ start: 0.92, duration: 280 }}>
		<p class="kicker">Game over</p>
		<div class="big mono">{hl.streak}</div>
		<p class="muted">
			{#if newBest}New personal best for {metric.label.toLowerCase()}!{:else}Best streak: {Math.max(best, hl.streak)}{/if}
		</p>
		{#if hl.right && hl.left}
			<p class="fact">
				{hl.right.name}: <b>{fmt(hl.value(hl.right))}</b> vs {hl.left.name}: <b>{fmt(hl.value(hl.left))}</b>
			</p>
		{/if}
		<div class="over-actions">
			<!-- svelte-ignore a11y_autofocus -->
			<button class="btn btn-primary btn-lg" onclick={() => start()} autofocus><RotateCcw size={17} /> Play again</button>
			<button class="btn btn-ghost" onclick={onback}>Back to menu</button>
		</div>
	</div>
{/if}

<div class="tools glass"><MapTools onreset={frame} /></div>

<style>
	.bar {
		position: fixed;
		z-index: 15;
		top: calc(14px + var(--safe-top));
		left: 14px;
		right: 14px;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 48px;
		padding: 0 18px 0 12px;
		border-radius: 16px;
		font-size: 19px;
		font-weight: 560;
	}

	.metric {
		display: flex;
		padding: 4px;
		border-radius: 14px;
		margin: 0 auto;
	}

	.metric button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 38px;
		padding: 0 14px;
		border-radius: 10px;
		font-weight: 600;
		font-size: 14px;
		color: var(--text-2);
	}

	.metric button.on {
		background: var(--accent-soft);
		color: var(--accent-2);
	}

	.streak {
		display: flex;
		align-items: center;
		gap: 14px;
		height: 48px;
		padding: 0 16px;
		border-radius: 16px;
		color: #fdba74;
	}

	.streak span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.streak .faint {
		color: var(--text-2);
	}

	.stage {
		position: fixed;
		z-index: 12;
		left: 50%;
		bottom: calc(86px + var(--safe-bottom));
		translate: -50% 0;
		display: flex;
		align-items: stretch;
		gap: 14px;
		width: min(940px, calc(100vw - 28px));
	}

	.card {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 20px;
		border-radius: var(--radius-l);
		min-width: 0;
		transition:
			border-color 0.3s,
			box-shadow 0.3s;
	}

	.card.left {
		border-color: rgba(124, 196, 255, 0.35);
	}

	.card.right {
		border-color: rgba(246, 196, 84, 0.35);
	}

	.card.good {
		border-color: #34d399;
		box-shadow:
			var(--shadow),
			0 0 40px -10px rgba(52, 211, 153, 0.55);
	}

	.card.bad {
		border-color: #f43f5e;
		animation: shake 0.45s;
	}

	.info h3 {
		font-size: 28px;
		line-height: 1.1;
		margin-top: 2px;
	}

	.value {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 8px;
		font-size: 26px;
		font-weight: 650;
		letter-spacing: -0.02em;
	}

	.value small {
		font-size: 13px;
		font-family: var(--font-ui);
		color: var(--text-3);
		font-weight: 500;
	}

	.ask {
		margin-top: 8px;
		color: var(--text-2);
		font-size: 15px;
	}

	.mark {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		color: #04120c;
	}

	.mark.ok {
		background: #34d399;
	}

	.mark.no {
		background: #f43f5e;
		color: #fff;
	}

	.buttons {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: auto;
	}

	.buttons .btn {
		height: 50px;
	}

	.buttons kbd {
		background: rgba(0, 0, 0, 0.12);
		border-color: rgba(0, 0, 0, 0.15);
		color: rgba(29, 20, 4, 0.75);
	}

	.btn-soft kbd {
		background: rgba(255, 255, 255, 0.06);
		border-color: var(--line);
	}

	.vs {
		align-self: center;
		font-size: 22px;
		font-style: italic;
		color: var(--text-3);
		flex: none;
	}

	.tools {
		position: fixed;
		z-index: 12;
		right: 14px;
		bottom: calc(16px + var(--safe-bottom));
		padding: 6px;
		border-radius: 16px;
	}

	.over-backdrop {
		position: fixed;
		inset: 0;
		z-index: 30;
		background: rgba(3, 5, 12, 0.55);
		-webkit-backdrop-filter: blur(4px);
		backdrop-filter: blur(4px);
	}

	.over {
		position: fixed;
		z-index: 31;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		width: min(400px, calc(100vw - 28px));
		padding: 28px;
		border-radius: var(--radius-l);
		text-align: center;
	}

	.big {
		font-size: 80px;
		font-weight: 650;
		line-height: 1;
		margin: 10px 0 6px;
		background: linear-gradient(180deg, #fff1c2, #f6c454);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	.fact {
		margin-top: 12px;
		font-size: 13.5px;
		color: var(--text-2);
	}

	.fact b {
		color: var(--text);
	}

	.over-actions {
		display: grid;
		gap: 8px;
		margin-top: 22px;
	}

	@media (max-width: 760px) {
		.bar {
			flex-wrap: wrap;
			left: 10px;
			right: 10px;
		}

		.back {
			height: 44px;
			font-size: 16px;
		}

		.metric {
			order: 3;
			margin: 0;
			width: 100%;
		}

		.metric button {
			flex: 1;
			justify-content: center;
		}

		.streak {
			height: 44px;
			margin-left: auto;
		}

		.stage {
			flex-direction: column;
			bottom: calc(10px + var(--safe-bottom));
			gap: 8px;
		}

		.vs {
			display: none;
		}

		.card {
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			padding: 14px;
			gap: 12px;
		}

		.card :global(.flag) {
			--w: 56px !important;
		}

		.info {
			flex: 1;
			min-width: 0;
		}

		.info h3 {
			font-size: 21px;
		}

		.value {
			font-size: 20px;
		}

		.buttons {
			width: 100%;
		}

		.tools {
			display: none;
		}
	}
</style>
