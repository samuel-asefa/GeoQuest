<script>
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { fly, scale } from 'svelte/transition';
	import Pause from '@lucide/svelte/icons/pause';
	import Flame from '@lucide/svelte/icons/flame';
	import Heart from '@lucide/svelte/icons/heart';
	import Timer from '@lucide/svelte/icons/timer';
	import { quiz } from '../game/quiz.svelte.js';
	import { MODES, LIVES, describe } from '../game/modes.js';
	import { dailyNumber } from '../game/rng.js';
	import { num, clock } from '../format.js';
	import { MODE_ICONS } from './icons.js';

	const config = $derived(quiz.config);
	const mode = $derived(config ? MODES[config.mode] : null);
	const Icon = $derived(config?.daily ? null : MODE_ICONS[/** @type {keyof typeof MODE_ICONS} */ (config?.mode ?? 'find')]);
	const title = $derived(config?.daily ? `Daily No. ${dailyNumber(config.daily)}` : (mode?.title ?? ''));

	const score = new Tween(0, { duration: 500, easing: cubicOut });
	$effect(() => {
		score.target = quiz.score;
	});

	const answered = $derived(quiz.results.length);
	const progress = $derived(quiz.total ? answered / quiz.total : 0);
	const timed = $derived(config?.rules === 'timed');
	const left = $derived(timed && config ? quiz.timeLeft / (config.duration * 1000) : 0);
	const mult = $derived(1 + Math.min(Math.max(quiz.streak - 1, 0), 10) * 0.1);

	/** @type {{ onpause: () => void }} */
	let { onpause } = $props();
</script>

<div class="hud-left glass" in:fly={{ y: -16, duration: 400 }}>
	<button class="icon-btn" onclick={onpause} aria-label="Pause"><Pause size={18} /></button>
	<div class="meta">
		<div class="title">
			{#if Icon}<span class="ico" style="color: {mode?.color}"><Icon size={14} /></span>{/if}
			{title}
		</div>
		<div class="sub">
			{#if config}{config.daily ? 'Mixed questions' : describe(config)}{/if}
		</div>
		{#if quiz.total}
			<div class="progress" aria-label="Progress">
				<div class="bar"><span style="width: {progress * 100}%"></span></div>
				<span class="mono count">{Math.min(answered + (quiz.status === 'playing' ? 1 : 0), quiz.total)}/{quiz.total}</span>
			</div>
		{:else}
			<div class="progress">
				<span class="mono count">{quiz.correct} correct · {answered} asked</span>
			</div>
		{/if}
	</div>
</div>

<div class="hud-right glass" in:fly={{ y: -16, duration: 400, delay: 60 }}>
	<div class="score">
		<span class="kicker">Score</span>
		<span class="value mono">{num(score.current)}</span>
	</div>
	<div class="side">
		{#if timed}
			<div class="clock" class:low={quiz.timeLeft < 10000}>
				<svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
					<circle cx="18" cy="18" r="15" class="track" />
					<circle cx="18" cy="18" r="15" class="ring" style="stroke-dashoffset: {94.25 * (1 - left)}" />
				</svg>
				<span class="mono">{clock(quiz.timeLeft + 999)}</span>
			</div>
		{:else}
			<div class="clock plain">
				<Timer size={15} />
				<span class="mono">{clock(quiz.elapsed)}</span>
			</div>
		{/if}
		{#if config?.rules === 'survival'}
			<div class="lives" aria-label="{quiz.lives} lives left">
				{#each Array(LIVES) as _, i}
					<span class:lost={i >= quiz.lives}><Heart size={15} fill="currentColor" /></span>
				{/each}
			</div>
		{/if}
		{#if quiz.streak >= 2}
			{#key quiz.streak}
				<div class="streak" in:scale={{ start: 0.6, duration: 300 }}>
					<Flame size={15} fill="currentColor" />
					<span class="mono">{quiz.streak}</span>
					<span class="mult mono">×{mult.toFixed(1)}</span>
				</div>
			{/key}
		{/if}
	</div>
</div>

<style>
	.hud-left,
	.hud-right {
		position: fixed;
		z-index: 12;
		top: calc(14px + var(--safe-top));
		border-radius: 18px;
	}

	.hud-left {
		left: 14px;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 18px 8px 8px;
		max-width: min(340px, 40vw);
	}

	.meta {
		min-width: 0;
		flex: 1;
	}

	.title {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 650;
		font-size: 14.5px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.ico {
		display: inline-grid;
	}

	.sub {
		font-size: 12px;
		color: var(--text-3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.progress {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 6px;
	}

	.bar {
		flex: 1;
		min-width: 90px;
		height: 5px;
		border-radius: 5px;
		background: rgba(255, 255, 255, 0.08);
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f2b53c, #ffe29a);
		transition: width 0.5s var(--ease-out);
		box-shadow: 0 0 12px rgba(246, 196, 84, 0.6);
	}

	.count {
		font-size: 12px;
		color: var(--text-2);
	}

	.hud-right {
		right: 14px;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 14px 10px 18px;
	}

	.score {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		line-height: 1.1;
	}

	.score .value {
		font-size: 26px;
		font-weight: 600;
		letter-spacing: -0.02em;
	}

	.side {
		display: flex;
		flex-direction: column;
		gap: 6px;
		align-items: flex-start;
	}

	.clock {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 14px;
		font-weight: 600;
	}

	.clock.plain {
		color: var(--text-2);
		font-weight: 500;
	}

	.clock svg {
		transform: rotate(-90deg);
	}

	.track {
		fill: none;
		stroke: rgba(255, 255, 255, 0.1);
		stroke-width: 3.5;
	}

	.ring {
		fill: none;
		stroke: var(--accent);
		stroke-width: 3.5;
		stroke-linecap: round;
		stroke-dasharray: 94.25;
		transition: stroke-dashoffset 0.15s linear;
	}

	.clock.low {
		color: var(--r0);
		animation: pulse-low 1s ease-in-out infinite;
	}

	.clock.low .ring {
		stroke: var(--r0);
	}

	@keyframes pulse-low {
		50% {
			opacity: 0.6;
		}
	}

	.lives {
		display: flex;
		gap: 3px;
		color: var(--r0);
	}

	.lives .lost {
		color: rgba(255, 255, 255, 0.15);
		transition: color 0.3s;
	}

	.streak {
		display: flex;
		align-items: center;
		gap: 4px;
		font-weight: 700;
		font-size: 13px;
		color: #fdba74;
	}

	.mult {
		font-size: 11px;
		padding: 1px 5px;
		border-radius: 6px;
		background: rgba(251, 146, 60, 0.15);
		color: #fed7aa;
	}

	@media (max-width: 760px) {
		.hud-left {
			left: 10px;
			top: calc(10px + var(--safe-top));
			padding: 6px 12px 6px 6px;
			max-width: calc(100vw - 180px);
		}

		.sub {
			display: none;
		}

		.bar {
			min-width: 50px;
		}

		.hud-right {
			right: 10px;
			top: calc(10px + var(--safe-top));
			gap: 10px;
			padding: 8px 12px;
		}

		.score .kicker {
			display: none;
		}

		.score .value {
			font-size: 20px;
		}
	}
</style>
