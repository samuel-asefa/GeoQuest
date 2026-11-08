<script>
	import { fly } from 'svelte/transition';
	import { base } from '$app/paths';
	import { cubicOut } from 'svelte/easing';
	import X from '@lucide/svelte/icons/x';
	import Users from '@lucide/svelte/icons/users';
	import Ruler from '@lucide/svelte/icons/ruler';
	import Landmark from '@lucide/svelte/icons/landmark';
	import Languages from '@lucide/svelte/icons/languages';
	import Coins from '@lucide/svelte/icons/coins';
	import Phone from '@lucide/svelte/icons/phone';
	import AtSign from '@lucide/svelte/icons/at-sign';
	import Earth from '@lucide/svelte/icons/earth';
	import Play from '@lucide/svelte/icons/play';
	import LocateFixed from '@lucide/svelte/icons/locate-fixed';
	import Flag from './Flag.svelte';
	import { data } from '../state/app.svelte.js';
	import { profile, masteryLevel } from '../state/profile.svelte.js';
	import { num, bigWords } from '../format.js';
	import { globe } from '../geo/controller.js';

	/**
	 * @type {{
	 *   id: string,
	 *   onclose: () => void,
	 *   onselect: (id: string) => void,
	 *   onquiz: (region: string) => void
	 * }}
	 */
	let { id, onclose, onselect, onquiz } = $props();

	const world = $derived(data.world);
	const c = $derived(world?.byId.get(id));

	const ranks = $derived.by(() => {
		if (!world || !c) return { pop: 0, area: 0, total: 0 };
		const sov = world.countries.filter((x) => x.sovereign);
		const byPop = [...sov].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0));
		const byArea = [...sov].sort((a, b) => (b.area ?? 0) - (a.area ?? 0));
		return {
			pop: byPop.findIndex((x) => x.id === c.id) + 1,
			area: byArea.findIndex((x) => x.id === c.id) + 1,
			total: sov.length
		};
	});

	const neighbours = $derived(c && world ? c.borders.map((b) => world.byId.get(b)).filter((x) => !!x) : []);
	const density = $derived(c?.pop && c?.area ? c.pop / c.area : null);
	const level = $derived(c ? masteryLevel(c.id) : -1);
	const levelLabel = $derived(['Needs work', 'Learning', 'Getting there', 'Mastered'][level] ?? 'Not quizzed yet');
	const m = $derived(c ? profile.mastery[c.id] : null);
</script>

{#if c}
	<aside class="card glass-strong" in:fly={{ x: 40, duration: 380, easing: cubicOut }} aria-label="{c.name} details">
		<div class="hero">
			{#key c.id}
				{#if c.flag}
					<div class="flag-bg" style="background-image: url({base}/flags/{c.a2}.svg)"></div>
					<div class="flag-main"><Flag code={c.a2} width={92} eager /></div>
				{/if}
			{/key}
			<button class="icon-btn close" onclick={onclose} aria-label="Close"><X size={19} /></button>
		</div>

		<div class="scroll">
			{#key c.id}
				<div class="head" in:fly={{ y: 8, duration: 260 }}>
					<p class="kicker">{c.subregion ?? c.region}{c.sovereign ? '' : ' · Territory'}</p>
					<h2 class="display">{c.name}</h2>
					{#if c.official !== c.name}<p class="muted official">{c.official}</p>{/if}
				</div>

				<div class="facts">
					<div class="fact wide">
						<Landmark size={16} />
						<div>
							<span class="kicker">Capital</span>
							<b>{c.capital.length ? c.capital.join(', ') : 'None'}</b>
						</div>
					</div>
					<div class="fact">
						<Users size={16} />
						<div>
							<span class="kicker">Population</span>
							<b>{bigWords(c.pop)}</b>
							{#if c.sovereign && ranks.pop}<small>#{ranks.pop} of {ranks.total}</small>{/if}
						</div>
					</div>
					<div class="fact">
						<Ruler size={16} />
						<div>
							<span class="kicker">Area</span>
							<b>{num(c.area)} km²</b>
							{#if c.sovereign && ranks.area}<small>#{ranks.area} of {ranks.total}</small>{/if}
						</div>
					</div>
					<div class="fact">
						<Languages size={16} />
						<div>
							<span class="kicker">Languages</span>
							<b>{c.langs.slice(0, 3).join(', ') || '—'}</b>
							{#if c.langs.length > 3}<small>+{c.langs.length - 3} more</small>{/if}
						</div>
					</div>
					<div class="fact">
						<Coins size={16} />
						<div>
							<span class="kicker">Currency</span>
							<b>{c.curr[0] ? `${c.curr[0].name}` : '—'}</b>
							{#if c.curr[0]}<small>{c.curr[0].code} {c.curr[0].symbol}</small>{/if}
						</div>
					</div>
					<div class="fact">
						<Earth size={16} />
						<div>
							<span class="kicker">Density</span>
							<b>{density ? `${num(density)} / km²` : '—'}</b>
							<small>{c.landlocked ? 'Landlocked' : 'Has coastline'}</small>
						</div>
					</div>
					<div class="fact">
						<Phone size={16} />
						<div>
							<span class="kicker">Calling code</span>
							<b class="mono">{c.idd ?? '—'}</b>
						</div>
					</div>
					<div class="fact">
						<AtSign size={16} />
						<div>
							<span class="kicker">Web domain</span>
							<b class="mono">{c.tld ?? '—'}</b>
						</div>
					</div>
					{#if c.demonym}
						<div class="fact">
							<Users size={16} />
							<div>
								<span class="kicker">People</span>
								<b>{c.demonym}</b>
							</div>
						</div>
					{/if}
				</div>

				{#if neighbours.length}
					<div class="block">
						<span class="kicker">Borders {neighbours.length} {neighbours.length === 1 ? 'country' : 'countries'}</span>
						<div class="neighbours">
							{#each neighbours as n (n.id)}
								<button class="chip" onclick={() => onselect(n.id)}>
									{#if n.flag}<Flag code={n.a2} width={18} />{/if}
									{n.name}
								</button>
							{/each}
						</div>
					</div>
				{:else if c.shape}
					<div class="block"><span class="kicker">No land borders</span></div>
				{/if}

				<div class="block record">
					<span class="kicker">Your record</span>
					<div class="mastery lvl{level}">
						<span class="meter">
							{#each [0, 1, 2, 3] as i}<span class:on={level >= i && level >= 0}></span>{/each}
						</span>
						<b>{levelLabel}</b>
					</div>
					{#if m}
						<div class="skills">
							{#each [['loc', 'Location'], ['cap', 'Capital'], ['flag', 'Flag']] as [k, label]}
								{@const st = m[/** @type {'loc'} */ (k)]}
								{#if st}
									<span><b class="mono">{st[1]}/{st[0]}</b> {label}</span>
								{/if}
							{/each}
						</div>
					{/if}
				</div>
			{/key}
		</div>

		<div class="actions">
			<button class="btn btn-soft" onclick={() => globe.flyToCountry(c.id, { fill: 0.5, maxK: 10 })}>
				<LocateFixed size={16} /> Centre
			</button>
			{#if c.continent}
				<button class="btn btn-primary" onclick={() => onquiz(/** @type {string} */ (c.continent))}>
					<Play size={15} fill="currentColor" /> Quiz me on {c.continent}
				</button>
			{/if}
		</div>
	</aside>
{/if}

<style>
	.card {
		position: fixed;
		z-index: 14;
		top: 16px;
		right: 16px;
		bottom: 16px;
		width: 390px;
		border-radius: var(--radius-l);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.hero {
		position: relative;
		height: 132px;
		flex: none;
		overflow: hidden;
		display: grid;
		place-items: center;
		background: rgba(0, 0, 0, 0.2);
	}

	.flag-bg {
		position: absolute;
		inset: -30px;
		background-size: cover;
		background-position: center;
		filter: blur(26px) saturate(140%);
		opacity: 0.55;
		animation: fade-in 0.5s both;
	}

	.flag-main {
		position: relative;
		animation: pop 0.5s var(--ease-spring) both;
	}

	.flag-main :global(.flag) {
		box-shadow:
			0 18px 40px -12px rgba(0, 0, 0, 0.8),
			0 0 0 1px rgba(255, 255, 255, 0.15);
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}

	.hero::after {
		content: '';
		position: absolute;
		inset: auto 0 0 0;
		height: 50px;
		background: linear-gradient(180deg, transparent, rgba(16, 22, 38, 0.95));
	}

	.close {
		position: absolute;
		top: 10px;
		right: 10px;
		z-index: 2;
		background: rgba(0, 0, 0, 0.35);
		color: #fff;
	}

	.scroll {
		flex: 1;
		overflow-y: auto;
		padding: 6px 22px 16px;
	}

	.head h2 {
		font-size: 34px;
		line-height: 1.05;
		margin-top: 4px;
		text-wrap: balance;
	}

	.official {
		margin-top: 4px;
		font-size: 13.5px;
	}

	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 18px;
	}

	.fact {
		display: flex;
		gap: 10px;
		padding: 11px 12px;
		border-radius: 13px;
		background: rgba(255, 255, 255, 0.035);
		border: 1px solid var(--line);
		color: var(--text-3);
		min-width: 0;
	}

	.fact.wide {
		grid-column: span 2;
	}

	.fact > :global(svg) {
		flex: none;
		margin-top: 2px;
	}

	.fact div {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.fact b {
		color: var(--text);
		font-weight: 600;
		font-size: 14px;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	.fact small {
		font-size: 12px;
		color: var(--text-2);
	}

	.block {
		margin-top: 18px;
		display: grid;
		gap: 10px;
	}

	.neighbours {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.neighbours .chip {
		height: 32px;
		padding: 0 11px 0 7px;
		color: var(--text);
	}

	.mastery {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.meter {
		display: flex;
		gap: 3px;
	}

	.meter span {
		width: 18px;
		height: 6px;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.1);
	}

	.lvl0 .meter span.on {
		background: var(--r0);
	}
	.lvl1 .meter span.on {
		background: var(--r3);
	}
	.lvl2 .meter span.on {
		background: var(--r2);
	}
	.lvl3 .meter span.on {
		background: var(--r1);
	}

	.skills {
		display: flex;
		gap: 14px;
		font-size: 13px;
		color: var(--text-2);
	}

	.skills b {
		color: var(--text);
	}

	.actions {
		display: flex;
		gap: 8px;
		padding: 14px 18px 18px;
		border-top: 1px solid var(--line);
	}

	.actions .btn-primary {
		flex: 1;
	}

	@media (max-width: 760px) {
		.card {
			top: auto;
			left: 0;
			right: 0;
			bottom: 0;
			width: 100%;
			max-height: 58dvh;
			border-radius: var(--radius-l) var(--radius-l) 0 0;
			padding-bottom: var(--safe-bottom);
		}

		.hero {
			height: 96px;
		}

		.head h2 {
			font-size: 28px;
		}
	}
</style>
