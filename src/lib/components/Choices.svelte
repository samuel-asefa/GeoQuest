<script>
	import { fly } from 'svelte/transition';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { quiz } from '../game/quiz.svelte.js';
	import { sfx } from '../audio/sfx.js';

	const q = $derived(quiz.q);
	const revealed = $derived(quiz.status === 'reveal');

	/** @param {string} id */
	function pick(id) {
		if (quiz.status !== 'playing' || quiz.removed.includes(id)) return;
		sfx.click();
		quiz.answer(id);
	}
</script>

{#if q?.choices}
	{#key q.n}
		<div class="choices" role="group" aria-label="Answer options">
			{#each q.choices as c, i (c.id)}
				{@const isAnswer = c.id === q.c.id}
				{@const isPicked = quiz.picked === c.id}
				{@const removed = quiz.removed.includes(c.id)}
				<button
					class="choice glass-strong"
					class:right={revealed && isAnswer}
					class:wrong={revealed && isPicked && !isAnswer}
					class:faded={removed || (revealed && !isAnswer && !isPicked)}
					disabled={removed || quiz.status !== 'playing'}
					onclick={() => pick(c.id)}
					in:fly={{ y: 16, duration: 300, delay: i * 45 }}
				>
					<kbd>{i + 1}</kbd>
					<span class="label">{c.name}</span>
					{#if revealed && isAnswer}
						<span class="mark"><Check size={18} strokeWidth={3} /></span>
					{:else if revealed && isPicked}
						<span class="mark"><X size={18} strokeWidth={3} /></span>
					{/if}
				</button>
			{/each}
		</div>
	{/key}
{/if}

<style>
	.choices {
		position: fixed;
		z-index: 12;
		left: 50%;
		bottom: calc(92px + var(--safe-bottom));
		translate: -50% 0;
		width: min(620px, calc(100vw - 20px));
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.choice {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 58px;
		padding: 10px 14px;
		border-radius: 16px;
		text-align: left;
		font-weight: 600;
		font-size: 16px;
		transition:
			transform 0.18s var(--ease-out),
			border-color 0.2s,
			background 0.2s,
			opacity 0.25s;
	}

	.choice:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: rgba(246, 196, 84, 0.5);
	}

	.choice:active:not(:disabled) {
		transform: scale(0.98);
	}

	.choice:disabled {
		cursor: default;
	}

	.label {
		flex: 1;
		line-height: 1.2;
	}

	.choice.right {
		border-color: var(--r1);
		background: linear-gradient(180deg, color-mix(in srgb, var(--r1) 28%, rgba(13, 18, 32, 0.95)), rgba(13, 18, 32, 0.95));
		box-shadow: 0 0 30px -6px color-mix(in srgb, var(--r1) 60%, transparent);
		animation: pop 0.4s var(--ease-spring);
	}

	.choice.wrong {
		border-color: var(--r0);
		background: linear-gradient(180deg, color-mix(in srgb, var(--r0) 26%, rgba(13, 18, 32, 0.95)), rgba(13, 18, 32, 0.95));
		animation: shake 0.45s;
	}

	.choice.faded {
		opacity: 0.35;
	}

	.mark {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.12);
	}

	@media (max-width: 760px) {
		.choices {
			bottom: calc(74px + var(--safe-bottom));
			gap: 8px;
		}

		.choice {
			min-height: 52px;
			font-size: 14.5px;
			padding: 8px 10px;
			gap: 8px;
		}

		kbd {
			display: none;
		}
	}
</style>
