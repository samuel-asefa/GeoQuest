/** Seeded randomness so daily challenges and shared links replay identically. */

/** @param {string} str */
export function hashString(str) {
	let h = 1779033703 ^ str.length;
	for (let i = 0; i < str.length; i++) {
		h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
		h = (h << 13) | (h >>> 19);
	}
	h = Math.imul(h ^ (h >>> 16), 2246822507);
	h = Math.imul(h ^ (h >>> 13), 3266489909);
	return (h ^= h >>> 16) >>> 0;
}

/** @param {number} a */
export function mulberry32(a) {
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** @param {string | number} seed */
export function rngFrom(seed) {
	return mulberry32(typeof seed === 'number' ? seed : hashString(String(seed)));
}

/**
 * @template T
 * @param {T[]} arr
 * @param {() => number} [rand]
 * @returns {T[]}
 */
export function shuffle(arr, rand = Math.random) {
	const a = [...arr];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

export function randomSeed() {
	return Math.floor(Math.random() * 2 ** 31).toString(36);
}

/** Local calendar date as YYYY-MM-DD. */
export function todayKey(d = new Date()) {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Puzzle number for a date key (#1 = 1 Jan 2025). */
export function dailyNumber(key = todayKey()) {
	const [y, m, d] = key.split('-').map(Number);
	return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2025, 0, 1)) / 864e5) + 1;
}

/** Key for the day before `key`. */
export function previousDay(key) {
	const [y, m, d] = key.split('-').map(Number);
	return todayKey(new Date(y, m - 1, d - 1));
}

/** Milliseconds until local midnight. */
export function msUntilTomorrow(now = new Date()) {
	const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
	return next.getTime() - now.getTime();
}
