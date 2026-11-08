<script>
	import { onMount } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Search from '@lucide/svelte/icons/search';
	import Dices from '@lucide/svelte/icons/dices';
	import Tags from '@lucide/svelte/icons/tags';
	import Brain from '@lucide/svelte/icons/brain';
	import X from '@lucide/svelte/icons/x';
	import CountryCard from './CountryCard.svelte';
	import MapTools from './MapTools.svelte';
	import Flag from './Flag.svelte';
	import { app, data, view, toast } from '../state/app.svelte.js';
	import { settings } from '../state/settings.svelte.js';
	import { recordExplored, masteryLevel } from '../state/profile.svelte.js';
	import { globe } from '../geo/controller.js';
	import { MAP, masteryColors } from '../geo/palette.js';
	import { normalize } from '../game/match.js';
	import { sfx } from '../audio/sfx.js';

	/** @type {{ onback: () => void, onquiz: (region: string) => void }} */
	let { onback, onquiz } = $props();

	const world = $derived(data.world);
	/** @type {string | null} */
	let selected = $state(app.exploreId);
	let showLabels = $state(true);
	let showMastery = $state(false);
	let query = $state('');
	let searchOpen = $state(false);
	let cursor = $state(0);
	/** @type {HTMLInputElement} */
	let searchInput;

	/** @param {string | null} id */
	function select(id, move = true) {
		selected = id;
		app.exploreId = id;
		if (!id) return;
		if (move) globe.flyToCountry(id, { fill: 0.45, maxK: 9 });
		const unlocked = recordExplored(id);
		for (const a of unlocked) {
			sfx.unlock();
			toast({ title: a.title, body: a.desc, icon: a.icon, tone: 'gold' }, 5000);
		}
	}

	// open straight onto a country if we came from the home globe
	onMount(() => {
		if (app.exploreId) select(app.exploreId);
		else globe.home();
	});

	function random() {
		if (!world) return;
		const pool = world.countries.filter((c) => c.sovereign && c.id !== selected);
		select(pool[Math.floor(Math.random() * pool.length)].id);
		sfx.click();
	}

	// ------------------------------------------------------------ search

	const results = $derived.by(() => {
		const q = normalize(query);
		if (!q || !world) return [];
		const scored = [];
		for (const c of world.countries) {
			const name = normalize(c.name);
			const caps = c.capitalAnswers;
			let s = -1;
			if (name.startsWith(q)) s = 0;
			else if (name.split(' ').some((w) => w.startsWith(q))) s = 1;
			else if (c.answers.some((a) => a.startsWith(q))) s = 2;
			else if (caps.some((a) => a.startsWith(q))) s = 3;
			else if (name.includes(q)) s = 4;
			else if (caps.some((a) => a.includes(q)) || c.answers.some((a) => a.includes(q))) s = 5;
			if (s >= 0) scored.push({ c, s: s + (c.sovereign ? 0 : 0.5) });
		}
		return scored
			.sort((a, b) => a.s - b.s || (b.c.pop ?? 0) - (a.c.pop ?? 0))
			.slice(0, 8)
			.map((x) => x.c);
	});

	$effect(() => {
		query;
		cursor = 0;
	});

	/** @param {KeyboardEvent} e */
	function onSearchKey(e) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			cursor = Math.min(results.length - 1, cursor + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			cursor = Math.max(0, cursor - 1);
		} else if (e.key === 'Enter' && results[cursor]) {
			e.preventDefault();
			choose(results[cursor].id);
		} else if (e.key === 'Escape') {
			e.stopPropagation();
			query = '';
			searchInput.blur();
			searchOpen = false;
		}
	}

	/** @param {string} id */
	function choose(id) {
		select(id);
		query = '';
		searchOpen = false;
		searchInput?.blur();
	}

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (app.panel || app.screen !== 'explore') return;
		const tag = /** @type {HTMLElement} */ (e.target)?.tagName;
		if (tag === 'INPUT') return;
		if (e.key === '/' || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
			e.preventDefault();
			searchInput?.focus();
		} else if (e.key === 'Escape') {
			if (selected) select(null);
			else onback();
		} else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) random();
		else if (e.key.toLowerCase() === 'l') showLabels = !showLabels;
		else if (e.key.toLowerCase() === 'm') showMastery = !showMastery;
	}

	// ------------------------------------------------------------ globe

	const mColors = $derived(masteryColors(settings.colorblind));
	const fills = $derived.by(() => {
		/** @type {Map<string, string>} */
		const out = new Map();
		if (!showMastery || !world) return out;
		for (const c of world.countries) {
			const l = masteryLevel(c.id);
			if (l >= 0) out.set(c.id, mColors[l]);
		}
		return out;
	});

	// Only drive the globe while this is the active screen (it keeps running during its fade-out).
	const mine = $derived(app.screen === 'explore');
	$effect(() => {
		if (!mine) return;
		const c = selected ? world?.byId.get(selected) : null;
		view.style = {
			fills,
			labels: showLabels ? 'all' : null,
			highlight: selected,
			highlightColor: MAP.accent,
			secondary: c ? new Set(c.borders) : null,
			secondaryColor: MAP.sky,
			pickable: 'all',
			markers: 'all'
		};
	});

	$effect(() => {
		if (!mine) return;
		const mobile = app.vw < 760;
		view.insets = mobile
			? { top: 120, bottom: selected ? Math.round(app.vh * 0.58) : 80 }
			: { top: 80, right: selected ? 410 : 0, bottom: 80 };
	});

	$effect(() => {
		if (!mine) return;
		/** @param {string | null} id */
		const pick = (id) => {
			if (id) {
				sfx.click();
				select(id);
			}
		};
		/** @param {string | null} id @param {{ x: number, y: number }} pt */
		const hover = (id, pt) => {
			const c = id ? world?.byId.get(id) : null;
			app.tooltip = c ? { id: c.id, x: pt.x, y: pt.y, extra: c.capital[0] ? `Capital: ${c.capital[0]}` : undefined } : null;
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

<div class="bar" transition:fade={{ duration: 200 }}>
	<button class="back glass" onclick={onback}>
		<ChevronLeft size={18} />
		<span class="display">Atlas</span>
	</button>

	<div class="search glass" class:open={searchOpen && results.length > 0}>
		<Search size={17} />
		<input
			bind:this={searchInput}
			bind:value={query}
			onfocus={() => (searchOpen = true)}
			onblur={() => setTimeout(() => (searchOpen = false), 150)}
			onkeydown={onSearchKey}
			placeholder="Search countries or capitals"
			aria-label="Search countries or capitals"
			autocomplete="off"
			spellcheck="false"
		/>
		{#if query}
			<button class="clear" onclick={() => (query = '')} aria-label="Clear search"><X size={15} /></button>
		{:else}
			<kbd>/</kbd>
		{/if}
		{#if searchOpen && results.length}
			<ul class="results glass-strong" in:fly={{ y: -6, duration: 160 }} role="listbox">
				{#each results as c, i (c.id)}
					<li role="option" aria-selected={i === cursor}>
						<button class:active={i === cursor} onmousedown={(e) => e.preventDefault()} onclick={() => choose(c.id)} onmouseenter={() => (cursor = i)}>
							{#if c.flag}<Flag code={c.a2} width={24} />{/if}
							<span class="r-name">{c.name}</span>
							<span class="r-cap">{c.capital[0] ?? ''}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>

{#if selected}
	{#key selected}
		<CountryCard id={selected} onclose={() => select(null)} onselect={(id) => select(id)} {onquiz} />
	{/key}
{/if}

<div class="dock glass" transition:fade={{ duration: 200 }}>
	<button class="tool" onclick={random} title="Random country (R)"><Dices size={17} /><span>Surprise me</span></button>
	<span class="sep"></span>
	<button class="icon-btn" class:on={showLabels} onclick={() => (showLabels = !showLabels)} aria-label="Toggle labels" aria-pressed={showLabels} title="Labels (L)">
		<Tags size={18} />
	</button>
	<button class="icon-btn" class:on={showMastery} onclick={() => (showMastery = !showMastery)} aria-label="Show your mastery" aria-pressed={showMastery} title="Mastery map (M)">
		<Brain size={18} />
	</button>
	<span class="sep"></span>
	<MapTools />
</div>

{#if showMastery}
	<div class="legend glass" transition:fly={{ y: 10, duration: 200 }}>
		<span class="kicker">Your mastery</span>
		{#each ['Needs work', 'Learning', 'Getting there', 'Mastered'] as label, i}
			<span class="lg"><i style="background: {mColors[i]}"></i>{label}</span>
		{/each}
		<span class="lg"><i style="background: {MAP.land}"></i>Not quizzed</span>
	</div>
{/if}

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
		pointer-events: none;
	}

	.bar > * {
		pointer-events: auto;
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

	.search {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		width: min(440px, calc(100vw - 180px));
		padding: 0 12px 0 16px;
		border-radius: 16px;
		margin: 0 auto;
		color: var(--text-3);
		transform: translateX(-60px);
	}

	.search:focus-within {
		border-color: rgba(246, 196, 84, 0.5);
		color: var(--text-2);
	}

	.search input {
		flex: 1;
		height: 100%;
		background: none;
		border: 0;
		outline: none;
		font-size: 15px;
		color: var(--text);
	}

	.search input::placeholder {
		color: var(--text-3);
	}

	.clear {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 8px;
		color: var(--text-2);
	}

	.results {
		position: absolute;
		top: calc(100% + 8px);
		left: 0;
		right: 0;
		list-style: none;
		margin: 0;
		padding: 6px;
		border-radius: 16px;
	}

	.results button {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 9px 10px;
		border-radius: 10px;
		text-align: left;
	}

	.results button.active {
		background: rgba(255, 255, 255, 0.07);
	}

	.r-name {
		flex: 1;
		font-weight: 600;
		color: var(--text);
	}

	.r-cap {
		font-size: 13px;
		color: var(--text-3);
	}

	.dock {
		position: fixed;
		z-index: 12;
		left: 50%;
		bottom: calc(16px + var(--safe-bottom));
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 6px;
		border-radius: 18px;
		transition: translate 0.35s var(--ease-out);
	}

	.tool {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 14px;
		border-radius: 12px;
		font-weight: 600;
		font-size: 14px;
	}

	.tool:hover {
		background: rgba(255, 255, 255, 0.08);
	}

	.sep {
		width: 1px;
		height: 26px;
		background: var(--line-2);
		margin: 0 4px;
	}

	.legend {
		position: fixed;
		z-index: 12;
		left: 14px;
		bottom: calc(16px + var(--safe-bottom));
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 14px;
		font-size: 12.5px;
	}

	.lg {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--text-2);
	}

	.lg i {
		width: 12px;
		height: 12px;
		border-radius: 4px;
	}

	@media (max-width: 1100px) {
		.search {
			transform: none;
			margin: 0 0 0 auto;
		}
	}

	@media (max-width: 760px) {
		.bar {
			flex-wrap: wrap;
			left: 10px;
			right: 10px;
			top: calc(10px + var(--safe-top));
		}

		.back {
			height: 44px;
			font-size: 17px;
		}

		.search {
			order: 3;
			width: 100%;
			height: 44px;
		}

		.search kbd {
			display: none;
		}

		.tool span {
			display: none;
		}

		.legend {
			display: none;
		}
	}
</style>
