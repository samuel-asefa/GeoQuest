<script>
	import { fly, scale } from 'svelte/transition';
	import { backOut, cubicOut } from 'svelte/easing';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import { quiz } from '../game/quiz.svelte.js';
	import { MODES } from '../game/modes.js';
	import { data } from '../state/app.svelte.js';
	import { ordinal } from '../format.js';
	import Flag from './Flag.svelte';
	import Shape from './Shape.svelte';

	const q = $derived(quiz.q);
	const m = $derived(q ? MODES[q.mode] : null);
	const c = $derived(q?.c);
	const fb = $derived(quiz.feedback);
	const world = $derived(data.world);

	const revealed = $derived(quiz.status === 'reveal');
	const tone = $derived(
		revealed ? (fb?.kind === 'correct' ? 'good' : 'bad') : fb?.kind === 'wrong' ? 'warn' : 'neutral'
	);

	/** Masked answer for typing hints: "F _ _ _ c e". */
	function mask(text, level) {
		let letter = 0;
		return [...text]
			.map((ch) => {
				if (!/\p{L}/u.test(ch)) return ch;
				const i = letter++;
				const show = level >= 2 ? i % 2 === 0 : i === 0;
				return show ? ch : '_';
			})
			.join('');
	}

	const answerText = $derived(
		c && m ? (m.answer === 'type-capital' ? (c.capital[0] ?? '') : c.name) : ''
	);

	const kicker = $derived.by(() => {
		if (!m) return '';
		switch (m.prompt) {
			case 'name':
				return 'Find';
			case 'capital':
				return 'Find the country whose capital is';
			case 'flag':
				return m.answer === 'map' ? 'Find the country with this flag' : 'Whose flag is this?';
			case 'highlight':
				return 'Name the highlighted country';
			case 'country':
				return 'What is the capital of';
			case 'shape':
				return 'Which country is this?';
		}
		return '';
	});

	const wrongName = $derived(fb?.kind === 'wrong' && fb.id ? world?.byId.get(fb.id)?.name : null);
	const feature = $derived(c && world ? world.featureById.get(c.id) : null);
</script>

{#if q && c && m}
	{#key q.n}
		<div
			class="prompt glass-strong {tone}"
			class:big={m.prompt === 'flag' || m.prompt === 'shape'}
			in:fly={{ y: -18, duration: 380, easing: cubicOut }}
		>
			{#key fb?.kind === 'wrong' ? fb.key : 0}
				<div class="inner" class:shake={fb?.kind === 'wrong'}>
					<p class="kicker">{kicker}</p>

					{#if m.prompt === 'name'}
						<h2 class="display name">{c.name}</h2>
					{:else if m.prompt === 'capital'}
						<h2 class="display name">{c.capital[0]}</h2>
					{:else if m.prompt === 'flag'}
						<div class="flag-wrap"><Flag code={c.a2} width={168} eager /></div>
					{:else if m.prompt === 'shape'}
						<div class="shape-wrap"><Shape {feature} country={c} width={240} height={150} /></div>
					{:else if m.prompt === 'country'}
						<h2 class="display name with-flag">
							{#if c.flag}<Flag code={c.a2} width={34} eager />{/if}
							{c.name}
						</h2>
					{:else if m.prompt === 'highlight'}
						<h2 class="display name masked" class:dim={!quiz.hints && !revealed}>
							{revealed ? c.name : quiz.hints ? mask(c.name, quiz.hints) : '? ? ?'}
						</h2>
					{/if}

					{#if m.answer === 'type-capital' && quiz.hints && !revealed}
						<p class="hintline mono">{mask(answerText, quiz.hints)}</p>
					{/if}

					{#if m.answer === 'map' && quiz.hints && !revealed}
						<p class="hintline" in:fly={{ y: 6, duration: 200 }}>
							<Lightbulb size={14} />
							Somewhere in {c.subregion ?? c.continent}{quiz.hints > 1 ? ' — look for the flash' : ''}
						</p>
					{/if}

					<div class="status">
						{#if revealed && fb?.kind === 'correct'}
							<span class="result good" in:scale={{ start: 0.6, duration: 380, easing: backOut }}>
								+{fb.points}
								<small>
									{fb.attempt > 1 ? `${ordinal(fb.attempt)} try` : 'first try'}{fb.mult > 1
										? ` · ×${fb.mult.toFixed(1)}`
										: ''}{fb.typo ? ' · close enough' : ''}
								</small>
							</span>
							{#if m.prompt !== 'name'}
								<span class="answer">
									{m.answer === 'type-capital' ? `${c.capital[0]}, ${c.name}` : c.name}
								</span>
							{/if}
						{:else if revealed}
							<span class="result bad" in:scale={{ start: 0.7, duration: 300 }}>
								{fb?.kind === 'skip' ? 'Skipped' : 'Missed'}
							</span>
							<span class="answer">
								{#if m.answer === 'type-capital'}
									The capital is <b>{c.capital.join(' / ')}</b>
								{:else if m.prompt === 'name'}
									Here it is
								{:else}
									It's <b>{c.name}</b>
								{/if}
							</span>
						{:else if fb?.kind === 'wrong'}
							<span class="answer warn-text">
								{#if wrongName}That's {wrongName}.{:else}Not quite.{/if}
								{fb.attemptsLeft} {fb.attemptsLeft === 1 ? 'try' : 'tries'} left
							</span>
						{:else if quiz.maxAttempts > 1}
							<span class="pips" aria-label="{quiz.maxAttempts - quiz.attempt + 1} tries left">
								{#each Array(quiz.maxAttempts) as _, i}
									<span class:used={i < quiz.attempt - 1}></span>
								{/each}
							</span>
						{/if}
					</div>
				</div>
			{/key}
		</div>
	{/key}
{/if}

<style>
	.prompt {
		position: fixed;
		z-index: 11;
		top: calc(14px + var(--safe-top));
		left: 50%;
		translate: -50% 0;
		min-width: 300px;
		max-width: min(520px, calc(100vw - 760px));
		padding: 14px 26px 14px;
		border-radius: 22px;
		text-align: center;
		transition:
			border-color 0.3s,
			box-shadow 0.3s;
	}

	.prompt.big {
		padding-top: 16px;
	}

	.prompt.good {
		border-color: color-mix(in srgb, var(--r1) 55%, transparent);
		box-shadow:
			var(--shadow),
			0 0 0 4px color-mix(in srgb, var(--r1) 12%, transparent),
			0 0 50px -10px color-mix(in srgb, var(--r1) 45%, transparent);
	}

	.prompt.bad {
		border-color: color-mix(in srgb, var(--r0) 55%, transparent);
		box-shadow:
			var(--shadow),
			0 0 0 4px color-mix(in srgb, var(--r0) 12%, transparent);
	}

	.prompt.warn {
		border-color: color-mix(in srgb, var(--r3) 45%, transparent);
	}

	.shake {
		animation: shake 0.45s both;
	}

	.kicker {
		margin-bottom: 4px;
	}

	.name {
		font-size: 34px;
		line-height: 1.1;
		font-weight: 560;
		color: var(--text);
		text-wrap: balance;
	}

	.with-flag {
		display: inline-flex;
		align-items: center;
		gap: 12px;
	}

	.masked {
		font-family: var(--font-mono);
		letter-spacing: 0.12em;
		font-size: 28px;
	}

	.masked.dim {
		color: var(--text-3);
	}

	.flag-wrap,
	.shape-wrap {
		display: flex;
		justify-content: center;
		margin: 10px 0 6px;
	}

	.flag-wrap :global(.flag) {
		box-shadow:
			0 20px 40px -18px rgba(0, 0, 0, 0.8),
			0 0 0 1px rgba(255, 255, 255, 0.1);
	}

	.hintline {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 6px;
		font-size: 13.5px;
		color: var(--accent-2);
	}

	.hintline.mono {
		font-size: 17px;
		letter-spacing: 0.14em;
	}

	.status {
		min-height: 26px;
		margin-top: 8px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.result {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		font-weight: 750;
		font-size: 17px;
		font-family: var(--font-mono);
	}

	.result small {
		font-family: var(--font-ui);
		font-size: 12px;
		font-weight: 600;
		opacity: 0.85;
	}

	.result.good {
		color: var(--r1);
	}

	.result.bad {
		color: var(--r0);
	}

	.answer {
		font-size: 14px;
		color: var(--text-2);
	}

	.answer b {
		color: var(--text);
	}

	.warn-text {
		color: #fed7aa;
	}

	.pips {
		display: flex;
		gap: 6px;
	}

	.pips span {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 8px rgba(246, 196, 84, 0.6);
		transition: all 0.3s;
	}

	.pips span.used {
		background: rgba(255, 255, 255, 0.14);
		box-shadow: none;
	}

	@media (max-width: 1100px) {
		.prompt {
			top: calc(84px + var(--safe-top));
			max-width: calc(100vw - 28px);
		}
	}

	@media (max-width: 760px) {
		.prompt {
			top: calc(70px + var(--safe-top));
			min-width: 0;
			width: calc(100vw - 20px);
			padding: 10px 16px;
			border-radius: 18px;
		}

		.name {
			font-size: 26px;
		}

		.flag-wrap :global(.flag) {
			--w: 120px !important;
		}
	}
</style>
