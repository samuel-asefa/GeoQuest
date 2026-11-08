import { shuffle } from './rng.js';

/** Compare two countries by population or area. One mistake ends the run. */

export const METRICS = {
	pop: { id: 'pop', label: 'Population', unit: 'people', question: 'a bigger population' },
	area: { id: 'area', label: 'Area', unit: 'km²', question: 'a larger area' }
};

export class HigherLower {
	/** @type {'pop' | 'area'} */
	metric = $state('pop');
	/** @type {import('../data/world.js').Country | null} */
	left = $state.raw(null);
	/** @type {import('../data/world.js').Country | null} */
	right = $state.raw(null);
	streak = $state(0);
	/** @type {'idle' | 'guess' | 'reveal' | 'over'} */
	status = $state('idle');
	/** @type {boolean | null} */
	correct = $state(null);
	/** @type {'higher' | 'lower' | null} */
	guessed = $state(null);

	/** @type {import('../data/world.js').Country[]} */
	#deck = [];
	/** @type {any} */
	#timer = 0;
	/** @type {(() => void) | null} */
	onAdvance = null;

	/** @param {import('../data/world.js').Country} c */
	value(c) {
		return (this.metric === 'pop' ? c.pop : c.area) ?? 0;
	}

	/**
	 * @param {import('../data/world.js').Country[]} countries
	 * @param {'pop' | 'area'} metric
	 */
	start(countries, metric) {
		clearTimeout(this.#timer);
		this.metric = metric;
		const pool = countries.filter((c) => c.sovereign && c.continent && (metric === 'pop' ? c.pop : c.area));
		this.#deck = shuffle(pool);
		this.streak = 0;
		this.correct = null;
		this.guessed = null;
		this.left = this.#draw(null);
		this.right = this.#draw(this.left);
		this.status = 'guess';
	}

	/** @param {import('../data/world.js').Country | null} against */
	#draw(against) {
		if (this.#deck.length < 2) this.#deck = shuffle([...this.#deck]);
		// avoid exact ties, they're no fun
		const i = this.#deck.findIndex((c) => !against || (c.id !== against.id && this.value(c) !== this.value(against)));
		const [c] = this.#deck.splice(Math.max(0, i), 1);
		return c;
	}

	/** @param {'higher' | 'lower'} dir */
	guess(dir) {
		if (this.status !== 'guess' || !this.left || !this.right) return null;
		const a = this.value(this.left);
		const b = this.value(this.right);
		const ok = dir === 'higher' ? b >= a : b <= a;
		this.guessed = dir;
		this.correct = ok;
		this.status = 'reveal';
		if (ok) this.streak += 1;
		this.#timer = setTimeout(() => {
			if (ok) {
				this.left = this.right;
				this.right = this.#draw(this.left);
				this.correct = null;
				this.guessed = null;
				this.status = 'guess';
				this.onAdvance?.();
			} else {
				this.status = 'over';
			}
		}, ok ? 1500 : 1900);
		return ok;
	}

	stop() {
		clearTimeout(this.#timer);
		this.status = 'idle';
	}
}

export const hl = new HigherLower();
