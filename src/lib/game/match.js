/** Answer checking for typing modes: forgiving about accents, punctuation and small typos. */

/** Same rules as scripts/build-data.mjs so typed text lines up with the stored answers. */
export function normalize(s) {
	return s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/\bst\.?\s/g, 'saint ')
		.replace(/['’`]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.replace(/^the /, '')
		.trim();
}

/** Optimal-string-alignment distance, bailing out once it exceeds `max`. */
export function editDistance(a, b, max = 2) {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	const prev2 = new Array(b.length + 1).fill(0);
	let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
			cur[j] = v;
			if (v < rowMin) rowMin = v;
		}
		if (rowMin > max) return max + 1;
		for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
		prev = cur;
	}
	return prev[b.length];
}

/**
 * @param {import('../data/world.js').Country} c
 * @param {'name' | 'capital'} kind
 */
function answersFor(c, kind) {
	return kind === 'capital' ? c.capitalAnswers : c.answers;
}

/** True when the text is exactly an accepted answer (used to auto-submit while typing). */
export function isExact(input, c, kind) {
	const n = normalize(input);
	return !!n && answersFor(c, kind).includes(n);
}

/**
 * Full check on submit.
 * @param {string} input
 * @param {import('../data/world.js').Country} c
 * @param {'name' | 'capital'} kind
 * @param {import('../data/world.js').Country[]} all
 * @returns {{ ok: boolean, typo?: boolean, other?: import('../data/world.js').Country }}
 */
export function checkTyped(input, c, kind, all) {
	const n = normalize(input);
	if (!n) return { ok: false };
	const answers = answersFor(c, kind);
	if (answers.includes(n)) return { ok: true };
	// An exact match for a different country is a wrong answer, never a typo.
	const other = all.find((x) => x.id !== c.id && answersFor(x, kind).includes(n));
	if (other) return { ok: false, other };
	const tol = n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0;
	if (tol && answers.some((a) => editDistance(n, a, tol) <= tol)) return { ok: true, typo: true };
	return { ok: false };
}
