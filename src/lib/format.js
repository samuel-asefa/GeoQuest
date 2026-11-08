const nf = new Intl.NumberFormat('en-US');
const compactNf = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** @param {number | null | undefined} n */
export const num = (n) => (n == null ? '—' : nf.format(Math.round(n)));

/** @param {number | null | undefined} n */
export const compact = (n) => (n == null ? '—' : compactNf.format(n));

/** @param {number} ms */
export function clock(ms) {
	const s = Math.max(0, Math.floor(ms / 1000));
	const m = Math.floor(s / 60);
	return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Hours, minutes, seconds: "03:12:09". */
export function countdown(ms) {
	const s = Math.max(0, Math.floor(ms / 1000));
	const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
	return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** @param {number} ms */
export function duration(ms) {
	const s = Math.round(ms / 1000);
	if (s < 60) return `${s}s`;
	const m = Math.floor(s / 60);
	if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
	return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** @param {number} x 0..1 */
export const pct = (x) => `${Math.round(x * 100)}%`;

/** @param {number} n */
export const ordinal = (n) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** Population in words: "331.4 million". */
export function bigWords(n) {
	if (n == null) return '—';
	if (n >= 1e9) return `${(n / 1e9).toFixed(2)} billion`;
	if (n >= 1e6) return `${(n / 1e6).toFixed(1)} million`;
	if (n >= 1e4) return `${Math.round(n / 1e3)} thousand`;
	return nf.format(n);
}
