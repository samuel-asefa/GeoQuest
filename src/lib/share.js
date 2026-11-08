import { base } from '$app/paths';
import { replaceState } from '$app/navigation';
import { MODES, REGIONS, RULES } from './game/modes.js';
import { dailyNumber } from './game/rng.js';
import { num, clock } from './format.js';

const SQUARES = { 1: '🟩', 2: '🟨', 3: '🟧', 0: '🟥' };

export function appUrl() {
	return `${location.origin}${base}/`;
}

/**
 * Share via the native sheet on phones, otherwise copy to the clipboard.
 * @returns {Promise<'shared' | 'copied' | 'cancelled' | 'failed'>}
 */
export async function shareText(text, url = '') {
	const full = url ? `${text}\n${url}` : text;
	if (navigator.share && matchMedia('(pointer: coarse)').matches) {
		try {
			await navigator.share({ text, url: url || undefined });
			return 'shared';
		} catch (e) {
			if (/** @type {Error} */ (e).name === 'AbortError') return 'cancelled';
		}
	}
	try {
		await navigator.clipboard.writeText(full);
		return 'copied';
	} catch {
		return 'failed';
	}
}

/** @param {number[]} grid */
export const emojiGrid = (grid) => grid.map((o) => SQUARES[/** @type {0|1|2|3} */ (o)] ?? '⬛').join('');

/** @param {string} key @param {{ score: number, grid: number[], time: number, correct: number }} entry */
export function dailyText(key, entry) {
	return [
		`GeoQuest Daily #${dailyNumber(key)} 🌍`,
		emojiGrid(entry.grid),
		`${entry.correct}/${entry.grid.length} · ${num(entry.score)} pts · ${clock(entry.time)}`
	].join('\n');
}

// ------------------------------------------------------------ challenge links

/** @param {object} obj */
function encode(obj) {
	const bytes = new TextEncoder().encode(JSON.stringify(obj));
	let bin = '';
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} str */
function decode(str) {
	const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
	const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
	return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * A link that replays the exact same questions.
 * @param {import('./game/quiz.svelte.js').QuizConfig} config
 * @param {number} score
 * @param {string} by
 */
export function challengeLink(config, score, by) {
	const payload = {
		m: config.mode,
		r: config.region,
		ru: config.rules,
		n: config.length,
		d: config.duration,
		t: config.territories ? 1 : 0,
		s: config.seed,
		sc: score,
		by: by.slice(0, 24)
	};
	return `${appUrl()}?c=${encode(payload)}`;
}

/** Parse ?c= from the current URL. Returns null if missing or invalid. */
export function readChallenge() {
	const raw = new URLSearchParams(location.search).get('c');
	if (!raw) return null;
	try {
		const p = decode(raw);
		if (!MODES[p.m] || !REGIONS.some((r) => r.id === p.r) || !RULES[p.ru] || typeof p.s !== 'string') return null;
		return {
			m: String(p.m),
			r: String(p.r),
			ru: String(p.ru),
			n: Number(p.n) || 0,
			d: Number(p.d) || 60,
			t: !!p.t,
			s: p.s.slice(0, 16),
			sc: Math.max(0, Number(p.sc) || 0),
			by: String(p.by ?? '').slice(0, 24)
		};
	} catch {
		return null;
	}
}

export function clearUrlParams() {
	try {
		replaceState(location.pathname, {});
	} catch {
		// router not ready yet; leaving the query in place is harmless
	}
}
