<script>
	import { fly } from 'svelte/transition';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import { quiz } from '../game/quiz.svelte.js';

	let value = $state('');
	/** @type {HTMLInputElement} */
	let input;

	const capital = $derived(quiz.mode?.answer === 'type-capital');
	const disabled = $derived(quiz.status !== 'playing' || quiz.paused);

	// fresh, focused field for every question
	$effect(() => {
		quiz.q?.n;
		value = '';
		queueMicrotask(() => input?.focus({ preventScroll: true }));
	});

	// after a wrong guess, select the text so retyping replaces it
	$effect(() => {
		if (quiz.feedback?.kind === 'wrong') queueMicrotask(() => input?.select());
	});

	$effect(() => {
		if (!quiz.paused && quiz.status === 'playing') queueMicrotask(() => input?.focus({ preventScroll: true }));
	});

	function oninput() {
		quiz.typed(value);
	}

	/** @param {SubmitEvent} e */
	function onsubmit(e) {
		e.preventDefault();
		if (!value.trim()) return;
		quiz.answer(value);
	}
</script>

<form class="type glass-strong" {onsubmit} in:fly={{ y: 20, duration: 350 }}>
	<input
		bind:this={input}
		bind:value
		{oninput}
		{disabled}
		class="field"
		type="text"
		inputmode="text"
		autocomplete="off"
		autocapitalize="words"
		spellcheck="false"
		enterkeyhint="go"
		placeholder={capital ? 'Type the capital…' : 'Type the country…'}
		aria-label={capital ? 'Capital city' : 'Country name'}
	/>
	<button class="go" type="submit" disabled={disabled || !value.trim()} aria-label="Submit answer">
		<CornerDownLeft size={18} />
	</button>
</form>

<style>
	.type {
		position: fixed;
		z-index: 12;
		left: 50%;
		bottom: calc(94px + var(--safe-bottom));
		translate: -50% 0;
		width: min(460px, calc(100vw - 24px));
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px;
		border-radius: 18px;
	}

	.field {
		flex: 1;
		height: 50px;
		padding: 0 16px;
		border: 0;
		outline: none;
		background: transparent;
		font-size: 19px;
		font-weight: 550;
		letter-spacing: -0.01em;
	}

	.field::placeholder {
		color: var(--text-3);
		font-weight: 450;
	}

	.type:focus-within {
		border-color: rgba(246, 196, 84, 0.5);
		box-shadow:
			var(--shadow),
			0 0 0 4px rgba(246, 196, 84, 0.1);
	}

	.go {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 13px;
		color: var(--accent-ink);
		background: linear-gradient(180deg, #ffd977, #f2b53c);
		transition: opacity 0.2s;
	}

	.go:disabled {
		opacity: 0.35;
	}

	@media (max-width: 760px) {
		.type {
			bottom: calc(76px + var(--safe-bottom));
		}
	}
</style>
