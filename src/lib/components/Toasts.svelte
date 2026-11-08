<script>
	import { fly } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { app } from '../state/app.svelte.js';
</script>

<div class="toasts" aria-live="polite">
	{#each app.toasts as t (t.id)}
		<div
			class="toast glass-strong {t.tone ?? 'info'}"
			in:fly={{ x: 40, duration: 380 }}
			out:fly={{ x: 40, duration: 240 }}
			animate:flip={{ duration: 260 }}
		>
			{#if t.icon}
				{@const Icon = t.icon}
				<span class="badge"><Icon size={18} /></span>
			{/if}
			<div>
				<div class="title">{t.title}</div>
				{#if t.body}<div class="body">{t.body}</div>{/if}
			</div>
		</div>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		top: calc(16px + var(--safe-top));
		right: 16px;
		z-index: 60;
		display: flex;
		flex-direction: column;
		gap: 10px;
		pointer-events: none;
		width: min(340px, calc(100vw - 32px));
	}

	.toast {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 16px 12px 12px;
		border-radius: 14px;
	}

	.badge {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 11px;
		flex: none;
		background: var(--sky-soft);
		color: var(--sky);
	}

	.gold .badge {
		background: linear-gradient(135deg, rgba(255, 217, 119, 0.3), rgba(242, 181, 60, 0.15));
		color: var(--accent-2);
		box-shadow: 0 0 20px -4px rgba(246, 196, 84, 0.5);
	}

	.good .badge {
		background: rgba(52, 211, 153, 0.15);
		color: var(--r1);
	}

	.title {
		font-weight: 650;
		font-size: 14px;
	}

	.body {
		font-size: 13px;
		color: var(--text-2);
	}
</style>
