<script>
	import Target from '@lucide/svelte/icons/target';
	import Lock from '@lucide/svelte/icons/lock';
	import Sheet from './Sheet.svelte';
	import Flag from './Flag.svelte';
	import { profile, levelInfo, masteredCount, masteryLevel, weakest } from '../state/profile.svelte.js';
	import { settings } from '../state/settings.svelte.js';
	import { data } from '../state/app.svelte.js';
	import { ACHIEVEMENTS } from '../game/achievements.js';
	import { MODES, REGIONS } from '../game/modes.js';
	import { num, pct, duration } from '../format.js';
	import { masteryColors } from '../geo/palette.js';

	/** @type {{ onclose: () => void, onpractice: (ids: string[]) => void }} */
	let { onclose, onpractice } = $props();

	const world = $derived(data.world);
	const level = $derived(levelInfo(profile.xp));
	const mastered = $derived(masteredCount());
	const weak = $derived(weakest(8));
	const unlockedCount = $derived(Object.keys(profile.achievements).length);
	const mColors = $derived(masteryColors(settings.colorblind));

	/** Mastery split per continent. */
	const continents = $derived.by(() => {
		if (!world) return [];
		return REGIONS.filter((r) => r.id !== 'world').map((r) => {
			const list = world.countries.filter((c) => c.sovereign && c.continent === r.id);
			const counts = [0, 0, 0, 0];
			let seen = 0;
			for (const c of list) {
				const l = masteryLevel(c.id);
				if (l >= 0) {
					counts[l]++;
					seen++;
				}
			}
			return { ...r, total: list.length, counts, seen };
		});
	});

	const bests = $derived(
		Object.entries(profile.bests)
			.map(([key, v]) => {
				const [mode, region, rules, extra] = key.split('|');
				return { key, mode, region, rules, extra, ...v };
			})
			.sort((a, b) => b.score - a.score)
			.slice(0, 8)
	);
</script>

<Sheet title="Your journey" subtitle="Progress is saved on this device." {onclose} width={480}>
	<div class="level">
		<div class="badge mono">{level.level}</div>
		<div class="lv-text">
			<div class="lv-title"><b>{settings.name || 'Explorer'}</b><span class="faint"> · Level {level.level} {level.title}</span></div>
			<div class="bar"><span style="width: {level.pct * 100}%"></span></div>
			<div class="faint small mono">{num(level.into)} / {num(level.need)} XP to level {level.level + 1}</div>
		</div>
	</div>

	<div class="stats">
		<div><b class="mono">{profile.games}</b><span>Games</span></div>
		<div><b class="mono">{pct(profile.answered ? profile.correct / profile.answered : 0)}</b><span>Accuracy</span></div>
		<div><b class="mono">{mastered}</b><span>Mastered</span></div>
		<div><b class="mono">{profile.bestStreak}</b><span>Best streak</span></div>
		<div><b class="mono">{profile.daily.best}</b><span>Daily streak</span></div>
		<div><b class="mono">{duration(profile.seconds * 1000)}</b><span>Played</span></div>
	</div>

	<section>
		<h3 class="kicker">Mastery by continent</h3>
		<div class="continents">
			{#each continents as r (r.id)}
				<div class="cont">
					<div class="cont-top">
						<span>{r.label}</span>
						<span class="faint mono">{r.counts[3]}/{r.total}</span>
					</div>
					<div class="stack" aria-label="{r.counts[3]} of {r.total} mastered">
						{#each [3, 2, 1, 0] as l}
							{#if r.counts[l]}
								<span style="width: {(r.counts[l] / r.total) * 100}%; background: {mColors[l]}"></span>
							{/if}
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</section>

	{#if weak.length}
		<section>
			<div class="sec-head">
				<h3 class="kicker">Needs practice</h3>
				<button class="btn btn-soft btn-sm" onclick={() => onpractice(weak.map((w) => w.id))}>
					<Target size={14} /> Practise these
				</button>
			</div>
			<ul class="weak">
				{#each weak as w (w.id)}
					{@const c = world?.byId.get(w.id)}
					{#if c}
						<li>
							{#if c.flag}<Flag code={c.a2} width={22} />{/if}
							<span class="nm">{c.name}</span>
							<span class="faint mono small">{w.seen - w.miss}/{w.seen} first try</span>
						</li>
					{/if}
				{/each}
			</ul>
		</section>
	{/if}

	{#if bests.length}
		<section>
			<h3 class="kicker">Personal bests</h3>
			<ul class="bests">
				{#each bests as b (b.key)}
					<li>
						<span class="nm">{MODES[b.mode]?.title ?? b.mode}</span>
						<span class="faint small">{REGIONS.find((r) => r.id === b.region)?.short ?? b.region} · {b.rules === 'classic' ? (b.extra === 'all' ? 'All' : b.extra) : b.rules === 'timed' ? `${b.extra}s` : 'Survival'}</span>
						<b class="mono">{num(b.score)}</b>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section>
		<h3 class="kicker">Achievements · {unlockedCount}/{ACHIEVEMENTS.length}</h3>
		<div class="achievements">
			{#each ACHIEVEMENTS as a (a.id)}
				{@const got = !!profile.achievements[a.id]}
				{@const Icon = a.icon}
				<div class="ach" class:got title={a.desc}>
					<span class="ach-icon">{#if got}<Icon size={18} />{:else}<Lock size={15} />{/if}</span>
					<span class="ach-text"><b>{a.title}</b><small>{a.desc}</small></span>
				</div>
			{/each}
		</div>
	</section>
</Sheet>

<style>
	.level {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border-radius: 18px;
		background:
			radial-gradient(100% 140% at 0% 0%, rgba(246, 196, 84, 0.16), transparent 60%),
			rgba(255, 255, 255, 0.03);
		border: 1px solid rgba(246, 196, 84, 0.25);
	}

	.badge {
		display: grid;
		place-items: center;
		width: 60px;
		height: 60px;
		border-radius: 18px;
		font-size: 26px;
		font-weight: 700;
		color: var(--accent-ink);
		background: linear-gradient(160deg, #fff1c2, #f6c454 55%, #e9962d);
		box-shadow: 0 14px 30px -12px rgba(246, 196, 84, 0.7);
		flex: none;
	}

	.lv-text {
		flex: 1;
		display: grid;
		gap: 6px;
	}

	.bar {
		height: 7px;
		border-radius: 7px;
		background: rgba(255, 255, 255, 0.08);
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f2b53c, #ffe29a);
	}

	.small {
		font-size: 12px;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin-top: 14px;
	}

	.stats div {
		display: flex;
		flex-direction: column;
		padding: 12px;
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.03);
		border: 1px solid var(--line);
	}

	.stats b {
		font-size: 20px;
		font-weight: 650;
	}

	.stats span {
		font-size: 12px;
		color: var(--text-3);
	}

	section {
		margin-top: 26px;
	}

	h3 {
		margin-bottom: 12px;
	}

	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}

	.sec-head h3 {
		margin: 0;
	}

	.continents {
		display: grid;
		gap: 12px;
	}

	.cont-top {
		display: flex;
		justify-content: space-between;
		font-size: 13.5px;
		margin-bottom: 6px;
	}

	.stack {
		display: flex;
		height: 8px;
		border-radius: 8px;
		overflow: hidden;
		background: rgba(255, 255, 255, 0.07);
	}

	.stack span {
		height: 100%;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}

	li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 4px;
		border-bottom: 1px solid var(--line);
		font-size: 14px;
	}

	li:last-child {
		border-bottom: 0;
	}

	.nm {
		flex: 1;
		font-weight: 550;
	}

	.bests li .nm {
		flex: none;
	}

	.bests li .small {
		flex: 1;
	}

	.achievements {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.ach {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px;
		border-radius: 13px;
		border: 1px solid var(--line);
		background: rgba(255, 255, 255, 0.02);
		opacity: 0.55;
	}

	.ach.got {
		opacity: 1;
		border-color: rgba(246, 196, 84, 0.3);
		background: linear-gradient(135deg, rgba(246, 196, 84, 0.1), rgba(246, 196, 84, 0.02));
	}

	.ach-icon {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 10px;
		flex: none;
		background: rgba(255, 255, 255, 0.06);
		color: var(--text-3);
	}

	.got .ach-icon {
		background: rgba(246, 196, 84, 0.18);
		color: var(--accent-2);
	}

	.ach-text {
		min-width: 0;
	}

	.ach b {
		display: block;
		font-size: 13px;
	}

	.ach small {
		display: block;
		font-size: 11.5px;
		color: var(--text-2);
		line-height: 1.3;
	}
</style>
