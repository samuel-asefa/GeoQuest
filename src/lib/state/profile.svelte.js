import { persisted } from './persist.svelte.js';
import { ACHIEVEMENTS } from '../game/achievements.js';
import { MODES, bestKey } from '../game/modes.js';
import { previousDay } from '../game/rng.js';

/** @typedef {[seen: number, correct: number, firstTry: number]} SkillStat */

export const profile = persisted('geoquest:profile', () => ({
	xp: 0,
	games: 0,
	answered: 0,
	correct: 0,
	firstTry: 0,
	bestStreak: 0,
	seconds: 0,
	created: Date.now(),
	/** @type {Record<string, { score: number, correct: number, answered: number, time: number, date: number }>} */
	bests: {},
	/** @type {Record<string, { loc?: SkillStat, cap?: SkillStat, flag?: SkillStat, last?: number }>} */
	mastery: {},
	/** @type {Record<string, number>} */
	achievements: {},
	daily: {
		streak: 0,
		best: 0,
		/** @type {string | null} */
		last: null,
		/** @type {Record<string, { score: number, grid: number[], time: number, correct: number }>} */
		history: {}
	},
	hl: { pop: 0, area: 0, games: 0 },
	/** @type {string[]} */
	explored: [],
	/** @type {Record<string, number>} */
	modes: {}
}));

// ------------------------------------------------------------ levels

const TITLES = [
	[1, 'Tourist'],
	[3, 'Backpacker'],
	[5, 'Navigator'],
	[8, 'Voyager'],
	[12, 'Cartographer'],
	[16, 'Explorer'],
	[22, 'Geographer'],
	[30, 'Atlas']
];

/** Total XP needed to reach a level. */
export const xpForLevel = (level) => 100 * (level - 1) * level;

export function levelInfo(xp) {
	const level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * xp) / 100)) / 2));
	const floor = xpForLevel(level);
	const next = xpForLevel(level + 1);
	const title = [...TITLES].reverse().find(([l]) => level >= l)?.[1] ?? 'Tourist';
	return { level, title, into: xp - floor, need: next - floor, pct: (xp - floor) / (next - floor) };
}

// ------------------------------------------------------------ mastery

/**
 * 0 weak · 1 learning · 2 good · 3 mastered, or -1 if never seen.
 * @param {string} id
 */
export function masteryLevel(id) {
	const m = profile.mastery[id];
	if (!m) return -1;
	let seen = 0;
	let score = 0;
	for (const k of /** @type {const} */ (['loc', 'cap', 'flag'])) {
		const s = m[k];
		if (!s) continue;
		seen += s[0];
		score += s[2] + (s[1] - s[2]) * 0.5;
	}
	if (!seen) return -1;
	const r = score / seen;
	if (r < 0.4) return 0;
	if (r < 0.7) return 1;
	if (r < 0.9 || seen < 3) return 2;
	return 3;
}

export function masteredCount() {
	let n = 0;
	for (const id in profile.mastery) if (masteryLevel(id) === 3) n++;
	return n;
}

/** Countries you get wrong most, for targeted practice. */
export function weakest(limit = 10) {
	return Object.entries(profile.mastery)
		.map(([id, m]) => {
			let seen = 0;
			let miss = 0;
			for (const k of /** @type {const} */ (['loc', 'cap', 'flag'])) {
				const s = m[k];
				if (!s) continue;
				seen += s[0];
				miss += s[0] - s[2];
			}
			return { id, seen, miss, ratio: seen ? miss / seen : 0 };
		})
		.filter((x) => x.miss > 0)
		.sort((a, b) => b.ratio - a.ratio || b.miss - a.miss)
		.slice(0, limit);
}

// ------------------------------------------------------------ recording

/**
 * @param {string} id
 * @param {'loc' | 'cap' | 'flag'} skill
 * @param {number} outcome 1-3 = solved on that try, 0 = missed
 */
export function recordAnswer(id, skill, outcome) {
	const m = (profile.mastery[id] ??= {});
	const s = (m[skill] ??= [0, 0, 0]);
	s[0] += 1;
	if (outcome > 0) s[1] += 1;
	if (outcome === 1) s[2] += 1;
	m.last = Date.now();
	profile.answered += 1;
	if (outcome > 0) profile.correct += 1;
	if (outcome === 1) profile.firstTry += 1;
}

export function recordExplored(id) {
	if (!profile.explored.includes(id)) profile.explored.push(id);
	return unlock({ type: 'explore' });
}

/** Unlock anything newly earned. Returns the new achievements. */
export function unlock(/** @type {{ type: 'game' | 'hl' | 'explore', s?: any }} */ ctx) {
	const mastered = masteredCount();
	const out = [];
	for (const a of ACHIEVEMENTS) {
		if (profile.achievements[a.id]) continue;
		try {
			if (a.check({ ...ctx, p: profile, mastered })) {
				profile.achievements[a.id] = Date.now();
				out.push(a);
			}
		} catch {
			// a broken check never blocks the others
		}
	}
	return out;
}

/**
 * Save a finished game.
 * @param {any} s summary from the quiz engine
 */
export function recordGame(s) {
	const before = levelInfo(profile.xp);
	const xp = Math.round(s.score / 4) + 15 * s.correct;
	profile.xp += xp;
	profile.games += 1;
	profile.seconds += Math.round(s.time / 1000);
	profile.bestStreak = Math.max(profile.bestStreak, s.bestStreak);
	const modeKey = s.config.daily ? 'daily' : s.config.mode;
	profile.modes[modeKey] = (profile.modes[modeKey] ?? 0) + 1;
	// every question type you answer counts as having tried that mode
	for (const r of s.results) profile.modes[r.mode] ??= 1;

	let prevBest = null;
	let newBest = false;
	let firstRecord = false;
	const key = bestKey(s.config);
	if (key && !s.config.daily && s.answered > 0) {
		prevBest = profile.bests[key] ?? null;
		if (!prevBest || s.score > prevBest.score) {
			newBest = !!prevBest;
			firstRecord = !prevBest;
			profile.bests[key] = {
				score: s.score,
				correct: s.correct,
				answered: s.answered,
				time: s.time,
				date: Date.now()
			};
		}
	}

	let dailyRecorded = false;
	if (s.config.daily && !profile.daily.history[s.config.daily]) {
		dailyRecorded = true;
		profile.daily.history[s.config.daily] = {
			score: s.score,
			grid: s.results.map((/** @type {any} */ r) => r.outcome),
			time: s.time,
			correct: s.correct
		};
		profile.daily.streak = profile.daily.last === previousDay(s.config.daily) ? profile.daily.streak + 1 : 1;
		profile.daily.best = Math.max(profile.daily.best, profile.daily.streak);
		profile.daily.last = s.config.daily;
	}

	const unlocked = unlock({ type: 'game', s });
	const after = levelInfo(profile.xp);
	return { xp, before, after, prevBest, newBest, firstRecord, unlocked, dailyRecorded };
}

/** @param {'pop' | 'area'} metric @param {number} streak */
export function recordHigherLower(metric, streak) {
	const prev = profile.hl[metric];
	profile.hl[metric] = Math.max(prev, streak);
	profile.hl.games += 1;
	profile.xp += streak * 20;
	return { prev, unlocked: unlock({ type: 'hl', s: { streak, metric } }) };
}

export function bestFor(config) {
	const key = bestKey(config);
	return key ? (profile.bests[key] ?? null) : null;
}

/** Best score of any setup for a mode, for the menu cards. */
export function topScore(modeId) {
	let best = 0;
	for (const [key, v] of Object.entries(profile.bests)) if (key.startsWith(modeId + '|')) best = Math.max(best, v.score);
	return best;
}

export function resetProfile() {
	const fresh = {
		xp: 0,
		games: 0,
		answered: 0,
		correct: 0,
		firstTry: 0,
		bestStreak: 0,
		seconds: 0,
		created: Date.now(),
		bests: {},
		mastery: {},
		achievements: {},
		daily: { streak: 0, best: 0, last: null, history: {} },
		hl: { pop: 0, area: 0, games: 0 },
		explored: [],
		modes: {}
	};
	Object.assign(profile, fresh);
}

export const SKILL_LABEL = { loc: 'Location', cap: 'Capital', flag: 'Flag' };
export { MODES };
