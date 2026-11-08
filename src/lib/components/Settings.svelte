<script>
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import Earth from '@lucide/svelte/icons/earth';
	import MapIcon from '@lucide/svelte/icons/map';
	import Sheet from './Sheet.svelte';
	import { settings } from '../state/settings.svelte.js';
	import { resetProfile } from '../state/profile.svelte.js';
	import { toast } from '../state/app.svelte.js';
	import { sfx } from '../audio/sfx.js';

	/** @type {{ onclose: () => void }} */
	let { onclose } = $props();
	let confirmReset = $state(false);

	/** @param {'sound' | 'haptics' | 'colorblind' | 'labels' | 'autoRotate'} key */
	function flip(key) {
		settings[key] = !settings[key];
		if (key === 'sound' && settings.sound) sfx.correct();
	}

	function reset() {
		resetProfile();
		confirmReset = false;
		toast({ title: 'Progress reset', body: 'A fresh start. The world awaits.', tone: 'info' });
	}
</script>

{#snippet toggle(/** @type {'sound' | 'haptics' | 'colorblind' | 'labels' | 'autoRotate'} */ key, /** @type {string} */ title, /** @type {string} */ desc)}
	<button class="row" role="switch" aria-checked={settings[key]} onclick={() => flip(key)}>
		<span class="text"><b>{title}</b><small>{desc}</small></span>
		<span class="switch" class:on={settings[key]}></span>
	</button>
{/snippet}

<Sheet title="Settings" {onclose} width={440}>
	<section>
		<h3 class="kicker">You</h3>
		<label class="field">
			<span class="text"><b>Display name</b><small>Shown on challenge links you send.</small></span>
			<input class="input" bind:value={settings.name} maxlength="24" placeholder="Explorer" autocomplete="nickname" />
		</label>
	</section>

	<section>
		<h3 class="kicker">Map</h3>
		<div class="seg" role="radiogroup" aria-label="Map style">
			<button role="radio" aria-checked={settings.view === 'globe'} class:on={settings.view === 'globe'} onclick={() => (settings.view = 'globe')}>
				<Earth size={16} /> 3D globe
			</button>
			<button role="radio" aria-checked={settings.view === 'flat'} class:on={settings.view === 'flat'} onclick={() => (settings.view = 'flat')}>
				<MapIcon size={16} /> Flat map
			</button>
		</div>
		{@render toggle('labels', 'Name countries after answering', 'Shows names on the map for countries you have already answered.')}
		{@render toggle('autoRotate', 'Spin the globe on the home screen', 'A slow, gentle rotation while you browse.')}
		{@render toggle('colorblind', 'Colour-blind friendly colours', 'Swaps green/red feedback for blue/magenta.')}
	</section>

	<section>
		<h3 class="kicker">Feel</h3>
		{@render toggle('sound', 'Sound effects', 'Little chimes for right and wrong answers.')}
		{#if settings.sound}
			<label class="field slider">
				<Volume2 size={16} />
				<input type="range" min="0" max="1" step="0.05" bind:value={settings.volume} onchange={() => sfx.correct()} aria-label="Volume" />
			</label>
		{/if}
		{@render toggle('haptics', 'Vibration', 'Haptic taps on phones that support it.')}
		<div class="field">
			<span class="text"><b>Motion</b><small>Reduce animations and camera flights.</small></span>
			<div class="seg small" role="radiogroup" aria-label="Motion">
				{#each [['system', 'Auto'], ['off', 'Full'], ['on', 'Reduced']] as [v, label]}
					<button role="radio" aria-checked={settings.motion === v} class:on={settings.motion === v} onclick={() => (settings.motion = /** @type {any} */ (v))}>{label}</button>
				{/each}
			</div>
		</div>
	</section>

	<section>
		<h3 class="kicker">Data</h3>
		{#if !confirmReset}
			<button class="btn btn-soft danger" onclick={() => (confirmReset = true)}>Reset all progress…</button>
		{:else}
			<div class="confirm">
				<p>This clears your XP, mastery, bests, achievements and daily streak on this device. It can't be undone.</p>
				<div class="confirm-actions">
					<button class="btn btn-ghost" onclick={() => (confirmReset = false)}>Cancel</button>
					<button class="btn btn-soft danger" onclick={reset}>Yes, reset everything</button>
				</div>
			</div>
		{/if}
	</section>
</Sheet>

<style>
	section {
		margin-top: 22px;
		display: grid;
		gap: 8px;
	}

	section:first-child {
		margin-top: 4px;
	}

	h3 {
		margin-bottom: 4px;
	}

	.row,
	.field {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		width: 100%;
		padding: 12px 14px;
		border-radius: 14px;
		border: 1px solid var(--line);
		background: rgba(255, 255, 255, 0.025);
		text-align: left;
	}

	.field {
		flex-wrap: wrap;
	}

	.field .input {
		flex: 1 1 100%;
	}

	.slider {
		flex-wrap: nowrap;
		color: var(--text-2);
	}

	.text b {
		display: block;
		font-weight: 600;
		font-size: 14.5px;
	}

	.text small {
		display: block;
		font-size: 12.5px;
		color: var(--text-2);
		margin-top: 2px;
	}

	.seg {
		display: flex;
		padding: 4px;
		gap: 4px;
		border-radius: 14px;
		background: rgba(0, 0, 0, 0.25);
		border: 1px solid var(--line);
	}

	.seg button {
		flex: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 40px;
		border-radius: 10px;
		font-weight: 600;
		font-size: 14px;
		color: var(--text-2);
	}

	.seg button.on {
		background: var(--accent-soft);
		color: var(--accent-2);
		box-shadow: inset 0 0 0 1px rgba(246, 196, 84, 0.35);
	}

	.seg.small {
		flex: 1 1 100%;
	}

	.seg.small button {
		height: 34px;
		font-size: 13px;
	}

	.danger {
		color: #fda4af;
		border-color: rgba(244, 63, 94, 0.3);
	}

	.confirm {
		padding: 14px;
		border-radius: 14px;
		border: 1px solid rgba(244, 63, 94, 0.35);
		background: rgba(244, 63, 94, 0.08);
		font-size: 14px;
		color: var(--text-2);
	}

	.confirm-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 12px;
	}
</style>
