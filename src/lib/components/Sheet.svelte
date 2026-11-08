<script>
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import X from '@lucide/svelte/icons/x';

	/**
	 * @type {{
	 *   title: string,
	 *   subtitle?: string,
	 *   onclose: () => void,
	 *   side?: 'right' | 'center',
	 *   width?: number,
	 *   children: import('svelte').Snippet,
	 *   footer?: import('svelte').Snippet
	 * }}
	 */
	let { title, subtitle = '', onclose, side = 'right', width = 440, children, footer } = $props();

	/** @type {HTMLElement} */
	let panel;
	const titleId = `sheet-${Math.random().toString(36).slice(2)}`;

	$effect(() => {
		const prev = /** @type {HTMLElement | null} */ (document.activeElement);
		panel?.focus();
		return () => prev?.focus?.();
	});

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			onclose();
		}
		if (e.key === 'Tab') {
			const els = /** @type {HTMLElement[]} */ ([
				...panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
			]).filter((el) => !el.hasAttribute('disabled'));
			if (!els.length) return;
			const first = els[0];
			const last = els[els.length - 1];
			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}
	}
</script>

<div class="backdrop" transition:fade={{ duration: 200 }} onclick={onclose} aria-hidden="true"></div>
<div
	class="sheet glass-strong {side}"
	style="--w: {width}px"
	role="dialog"
	aria-modal="true"
	aria-labelledby={titleId}
	tabindex="-1"
	bind:this={panel}
	{onkeydown}
	transition:fly={side === 'right' ? { x: 40, duration: 320, easing: cubicOut } : { y: 24, duration: 320, easing: cubicOut }}
>
	<header>
		<div>
			<h2 id={titleId} class="display">{title}</h2>
			{#if subtitle}<p class="muted">{subtitle}</p>{/if}
		</div>
		<button class="icon-btn" onclick={onclose} aria-label="Close"><X size={20} /></button>
	</header>
	<div class="body">
		{@render children()}
	</div>
	{#if footer}
		<footer>{@render footer()}</footer>
	{/if}
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: rgba(3, 5, 12, 0.55);
		-webkit-backdrop-filter: blur(3px);
		backdrop-filter: blur(3px);
	}

	.sheet {
		position: fixed;
		z-index: 41;
		display: flex;
		flex-direction: column;
		outline: none;
		max-height: calc(100dvh - 32px);
	}

	.sheet.right {
		top: 16px;
		right: 16px;
		bottom: 16px;
		width: min(var(--w), calc(100vw - 32px));
		border-radius: var(--radius-l);
	}

	.sheet.center {
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		width: min(var(--w), calc(100vw - 28px));
		border-radius: var(--radius-l);
	}

	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
		padding: 22px 22px 14px 24px;
	}

	h2 {
		font-size: 26px;
		line-height: 1.1;
	}

	header p {
		margin-top: 6px;
		font-size: 14px;
	}

	.body {
		flex: 1;
		overflow-y: auto;
		padding: 4px 24px 24px;
		overscroll-behavior: contain;
	}

	footer {
		padding: 14px 24px 20px;
		border-top: 1px solid var(--line);
		display: flex;
		gap: 10px;
		justify-content: flex-end;
	}

	@media (max-width: 760px) {
		.sheet.right,
		.sheet.center {
			top: auto;
			left: 0;
			right: 0;
			bottom: 0;
			translate: none;
			width: 100%;
			max-height: 88dvh;
			border-radius: var(--radius-l) var(--radius-l) 0 0;
			padding-bottom: var(--safe-bottom);
		}
	}
</style>
