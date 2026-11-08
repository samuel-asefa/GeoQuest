import { MODES, LIVES, buildPool, dailyQuestions, makeChoices } from './modes.js';
import { rngFrom, shuffle, randomSeed } from './rng.js';
import { checkTyped, isExact } from './match.js';
import { recordAnswer } from '../state/profile.svelte.js';

/** Points for solving on the 1st / 2nd / 3rd try. */
const BASE = [0, 100, 60, 30];
/** Multiplier after 0 / 1 / 2 hints. */
const HINT_FACTOR = [1, 0.7, 0.45];
const REVEAL = { mapCorrect: 750, otherCorrect: 1150, miss: 2100 };
const TIME_PENALTY = 3000;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * @typedef {import('../data/world.js').Country} Country
 * @typedef {{ c: Country, mode: string, choices: Country[] | null, t0: number, n: number }} Question
 * @typedef {{ id: string, mode: string, outcome: number, points: number, time: number, hints: number, skipped?: boolean }} Result
 * @typedef {{
 *   mode: string, region: string, rules: 'classic' | 'timed' | 'survival',
 *   length: number, duration: number, territories: boolean,
 *   seed?: string, ids?: string[], daily?: string,
 *   challenge?: { score: number, by: string } | null
 * }} QuizConfig
 */

export class Quiz {
	/** @type {'idle' | 'playing' | 'reveal' | 'done'} */
	status = $state('idle');
	/** @type {QuizConfig | null} */
	config = $state.raw(null);
	/** @type {Question | null} */
	q = $state.raw(null);
	index = $state(0);
	/** questions in this game, 0 when endless */
	total = $state(0);
	attempt = $state(1);
	maxAttempts = $state(3);
	hints = $state(0);
	/** @type {string[]} */
	wrong = $state.raw([]);
	/** @type {string[]} */
	removed = $state.raw([]);
	/** @type {string | null} */
	picked = $state(null);
	/** @type {Result[]} */
	results = $state.raw([]);
	score = $state(0);
	streak = $state(0);
	bestStreak = $state(0);
	lives = $state(LIVES);
	elapsed = $state(0);
	timeLeft = $state(0);
	paused = $state(false);
	/** @type {any} */
	feedback = $state.raw(null);
	/** @type {any} */
	summary = $state.raw(null);

	/** @type {import('../data/world.js').World | null} */
	#world = null;
	/** @type {{ c: Country, mode: string }[]} */
	#queue = [];
	/** @type {Country[]} */
	#pool = [];
	#rand = Math.random;
	/** @type {any} */
	#tick = 0;
	/** @type {any} */
	#reveal = 0;
	#clockStart = 0;
	#clockAccum = 0;
	#penalty = 0;
	#pausedAt = 0;
	#qPaused = 0;
	/** @type {Map<string, Set<Function>>} */
	#listeners = new Map();

	get mode() {
		return this.q ? MODES[this.q.mode] : null;
	}

	/** Countries that can come up in this game. */
	get pool() {
		return this.#pool;
	}

	get correct() {
		return this.results.filter((r) => r.outcome > 0).length;
	}

	/**
	 * @param {string} event
	 * @param {Function} fn
	 */
	on(event, fn) {
		let set = this.#listeners.get(event);
		if (!set) this.#listeners.set(event, (set = new Set()));
		set.add(fn);
		return () => set.delete(fn);
	}

	/** @param {string} event @param {any} [payload] */
	#emit(event, payload) {
		for (const fn of this.#listeners.get(event) ?? []) {
			try {
				fn(payload);
			} catch (e) {
				console.error(e);
			}
		}
	}

	/**
	 * @param {QuizConfig} config
	 * @param {import('../data/world.js').World} world
	 */
	start(config, world) {
		this.#stopTimers();
		this.#world = world;
		const seed = config.seed ?? randomSeed();
		this.config = { ...config, seed };
		this.#rand = rngFrom(`${seed}:${config.mode}:${config.region}:${config.daily ?? ''}`);

		let queue;
		if (config.daily) {
			queue = dailyQuestions(world.countries, config.daily);
			this.#pool = queue.map((x) => x.c);
		} else {
			const pool = config.ids
				? config.ids.map((id) => world.byId.get(id)).filter((c) => !!c)
				: buildPool(world.countries, config);
			this.#pool = /** @type {Country[]} */ (pool);
			queue = shuffle(this.#pool, this.#rand).map((c) => ({ c, mode: config.mode }));
			if (config.rules === 'classic' && config.length) queue = queue.slice(0, config.length);
		}
		this.#queue = queue;
		this.total = config.rules === 'timed' ? 0 : queue.length;

		this.results = [];
		this.score = 0;
		this.streak = 0;
		this.bestStreak = 0;
		this.lives = LIVES;
		this.summary = null;
		this.feedback = null;
		this.paused = false;
		this.elapsed = 0;
		this.timeLeft = config.rules === 'timed' ? config.duration * 1000 : 0;
		this.#penalty = 0;
		this.#clockAccum = 0;
		this.#clockStart = performance.now();
		this.#tick = setInterval(() => this.#onTick(), 100);
		this.#emit('start', this.config);
		this.#ask(0);
	}

	/** New game with the same options (fresh order unless it's a fixed challenge). */
	restart() {
		if (!this.config || !this.#world) return;
		const keepSeed = !!this.config.daily || !!this.config.challenge;
		this.start({ ...this.config, seed: keepSeed ? this.config.seed : undefined }, this.#world);
	}

	/** @param {number} i */
	#ask(i) {
		let item = this.#queue[i];
		if (!item && this.config?.rules === 'timed' && this.#pool.length) {
			const more = shuffle(this.#pool, this.#rand).map((c) => ({ c, mode: /** @type {QuizConfig} */ (this.config).mode }));
			if (more.length > 1 && more[0].c.id === this.#queue.at(-1)?.c.id) more.push(/** @type {any} */ (more.shift()));
			this.#queue.push(...more);
			item = this.#queue[i];
		}
		if (!item || !this.#world) return this.#finish();
		const m = MODES[item.mode];
		this.index = i;
		this.q = {
			...item,
			choices: m.answer === 'choice' ? makeChoices(item.c, this.#world.countries, item.mode, this.#rand) : null,
			t0: performance.now(),
			n: i
		};
		this.#qPaused = 0;
		this.attempt = 1;
		this.maxAttempts = m.answer === 'choice' ? 1 : 3;
		this.hints = 0;
		this.wrong = [];
		this.removed = [];
		this.picked = null;
		this.feedback = null;
		this.status = 'playing';
		this.#emit('question', this.q);
	}

	/** Submit an answer: a country id (map / choice) or typed text. */
	answer(value) {
		if (this.status !== 'playing' || this.paused || !this.q || !this.#world) return;
		const { c, mode } = this.q;
		const m = MODES[mode];
		if (m.answer === 'map') {
			if (!value) return;
			const twins = m.skill === 'flag' ? (c.flagTwins ?? []) : [];
			if (value === c.id || twins.includes(value)) return this.#correct(value);
			if (this.wrong.includes(value)) return;
			return this.#wrongTry(value);
		}
		if (m.answer === 'choice') {
			this.picked = value;
			if (value === c.id) return this.#correct(value);
			this.wrong = [value];
			return this.#miss('miss', value);
		}
		const text = String(value ?? '');
		if (!text.trim()) return;
		const res = checkTyped(text, c, m.answer === 'type-capital' ? 'capital' : 'name', this.#world.countries);
		if (res.ok) return this.#correct(null, res.typo);
		return this.#wrongTry(res.other?.id ?? null, text);
	}

	/** Called on every keystroke in typing modes: accepts as soon as the text is exactly right. */
	typed(value) {
		if (this.status !== 'playing' || this.paused || !this.q) return false;
		const m = MODES[this.q.mode];
		if (!m.answer.startsWith('type')) return false;
		if (!isExact(value, this.q.c, m.answer === 'type-capital' ? 'capital' : 'name')) return false;
		this.#correct(null);
		return true;
	}

	skip() {
		if (this.status !== 'playing' || this.paused) return;
		this.#miss('skip');
	}

	hint() {
		if (this.status !== 'playing' || this.paused || !this.q) return;
		const m = MODES[this.q.mode];
		const max = m.answer === 'choice' ? 1 : 2;
		if (this.hints >= max) return;
		this.hints += 1;
		if (m.answer === 'choice' && this.q.choices) {
			const wrongs = this.q.choices.filter((x) => x.id !== this.q?.c.id);
			this.removed = shuffle(wrongs, this.#rand)
				.slice(0, 2)
				.map((x) => x.id);
		}
		this.#emit('hint', { level: this.hints, mode: m, q: this.q });
	}

	/** Move on from a revealed answer. */
	next() {
		if (this.status !== 'reveal' || this.paused) return;
		clearTimeout(this.#reveal);
		if (this.#isOver()) this.#finish();
		else this.#ask(this.index + 1);
	}

	pause() {
		if (this.paused || (this.status !== 'playing' && this.status !== 'reveal')) return;
		this.paused = true;
		this.#pausedAt = performance.now();
		this.#clockAccum += this.#pausedAt - this.#clockStart;
		clearTimeout(this.#reveal);
	}

	resume() {
		if (!this.paused) return;
		this.#qPaused += performance.now() - this.#pausedAt;
		this.#clockStart = performance.now();
		this.paused = false;
		if (this.status === 'reveal') this.#schedule(450);
	}

	/** End now and show results for what was answered. */
	finishEarly() {
		if (this.status === 'idle' || this.status === 'done') return;
		if (this.paused) {
			this.#clockStart = performance.now();
			this.paused = false;
		}
		this.#finish(true);
	}

	quit() {
		this.#stopTimers();
		this.status = 'idle';
		this.q = null;
		this.paused = false;
		this.feedback = null;
		this.#emit('quit');
	}

	// ------------------------------------------------------------ internals

	#qTime() {
		if (!this.q) return 0;
		return performance.now() - this.q.t0 - this.#qPaused;
	}

	/** @param {Omit<Result, 'id' | 'mode' | 'hints'>} r */
	#record(r) {
		if (!this.q) return;
		const res = { id: this.q.c.id, mode: this.q.mode, hints: this.hints, ...r };
		this.results = [...this.results, res];
		recordAnswer(res.id, MODES[res.mode].skill, res.outcome);
	}

	/** @param {string | null} id @param {boolean} [typo] */
	#correct(id, typo = false) {
		if (!this.q) return;
		const t = this.#qTime();
		const attempt = this.attempt;
		const base = BASE[attempt] * HINT_FACTOR[this.hints];
		const speed = Math.round(50 * clamp(1 - (t - 1500) / 8500, 0, 1) * HINT_FACTOR[this.hints]);
		this.streak += 1;
		this.bestStreak = Math.max(this.bestStreak, this.streak);
		const mult = 1 + Math.min(this.streak - 1, 10) * 0.1;
		const points = Math.round((base + speed) * mult);
		this.score += points;
		this.#record({ outcome: attempt, points, time: t });
		this.feedback = {
			kind: 'correct',
			points,
			attempt,
			mult,
			speed,
			typo,
			streak: this.streak,
			id: id ?? this.q.c.id,
			key: performance.now()
		};
		this.status = 'reveal';
		this.#emit('correct', this.feedback);
		const m = MODES[this.q.mode];
		this.#schedule(m.answer === 'map' ? REVEAL.mapCorrect : REVEAL.otherCorrect);
	}

	/** @param {string | null} id @param {string} [text] */
	#wrongTry(id, text) {
		this.streak = 0;
		if (id) this.wrong = [...this.wrong, id];
		if (this.config?.rules === 'timed') this.#penalty += TIME_PENALTY;
		const last = this.attempt >= this.maxAttempts;
		this.feedback = {
			kind: 'wrong',
			id,
			text,
			attemptsLeft: this.maxAttempts - this.attempt,
			key: performance.now()
		};
		this.#emit('wrong', this.feedback);
		if (last) this.#miss('miss', id);
		else this.attempt += 1;
	}

	/** @param {'miss' | 'skip'} kind @param {string | null} [id] */
	#miss(kind, id = null) {
		this.streak = 0;
		this.#record({ outcome: 0, points: 0, time: this.#qTime(), skipped: kind === 'skip' });
		if (this.config?.rules === 'survival') this.lives = Math.max(0, this.lives - 1);
		this.feedback = { kind, id, key: performance.now() };
		this.status = 'reveal';
		this.#emit('miss', this.feedback);
		this.#schedule(REVEAL.miss);
	}

	/** @param {number} ms */
	#schedule(ms) {
		clearTimeout(this.#reveal);
		this.#reveal = setTimeout(() => this.next(), ms);
	}

	#isOver() {
		const rules = this.config?.rules;
		if (rules === 'timed') return this.timeLeft <= 0;
		if (rules === 'survival' && this.lives <= 0) return true;
		return this.index + 1 >= this.#queue.length;
	}

	#onTick() {
		if (this.paused || this.status === 'done' || this.status === 'idle' || !this.config) return;
		this.elapsed = this.#clockAccum + (performance.now() - this.#clockStart);
		if (this.config.rules === 'timed') {
			const left = Math.max(0, this.config.duration * 1000 - this.elapsed - this.#penalty);
			this.timeLeft = left;
			if (left <= 0) this.#finish();
		}
	}

	#stopTimers() {
		clearInterval(this.#tick);
		clearTimeout(this.#reveal);
	}

	/** @param {boolean} [quit] */
	#finish(quit = false) {
		if (this.status === 'done' || !this.config) return;
		this.#stopTimers();
		if (!this.paused) this.elapsed = this.#clockAccum + (performance.now() - this.#clockStart);
		const res = this.results;
		const answered = res.length;
		const correct = res.filter((r) => r.outcome > 0).length;
		const firstTry = res.filter((r) => r.outcome === 1).length;
		const weight = (/** @type {number} */ o) => (o === 1 ? 1 : o === 2 ? 0.6 : o === 3 ? 0.3 : 0);
		const quality = answered ? res.reduce((s, r) => s + weight(r.outcome), 0) / answered : 0;
		const grade = !answered
			? '–'
			: quality >= 0.95
				? 'S'
				: quality >= 0.85
					? 'A'
					: quality >= 0.7
						? 'B'
						: quality >= 0.5
							? 'C'
							: 'D';
		const times = res.filter((r) => r.outcome > 0).map((r) => r.time);
		this.summary = {
			config: this.config,
			score: this.score,
			results: res,
			answered,
			correct,
			firstTry,
			accuracy: answered ? correct / answered : 0,
			quality,
			grade,
			time: this.elapsed,
			bestStreak: this.bestStreak,
			avgTime: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0,
			missed: res.filter((r) => r.outcome === 0).map((r) => r.id),
			quit,
			lives: this.lives,
			challenge: this.config.challenge ?? null
		};
		this.status = 'done';
		this.paused = false;
		this.#emit('finish', this.summary);
	}
}

export const quiz = new Quiz();
