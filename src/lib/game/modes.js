import { rngFrom, shuffle } from './rng.js';

/**
 * @typedef {'name' | 'capital' | 'flag' | 'highlight' | 'country' | 'shape'} PromptKind
 * @typedef {'map' | 'type-name' | 'type-capital' | 'choice'} AnswerKind
 * @typedef {'loc' | 'cap' | 'flag'} Skill
 * @typedef {{ id: string, title: string, short: string, blurb: string, prompt: PromptKind, answer: AnswerKind, skill: Skill, tag: string, color: string }} Mode
 */

/** @type {Record<string, Mode>} */
export const MODES = {
	find: {
		id: 'find',
		title: 'Find the Country',
		short: 'Countries',
		blurb: 'We name a country. You find it on the globe.',
		prompt: 'name',
		answer: 'map',
		skill: 'loc',
		tag: 'Map',
		color: '#7cc4ff'
	},
	capitals: {
		id: 'capitals',
		title: 'Capital Hunt',
		short: 'Capitals',
		blurb: 'Given a capital city, click the country it belongs to.',
		prompt: 'capital',
		answer: 'map',
		skill: 'cap',
		tag: 'Map',
		color: '#c4a5ff'
	},
	flags: {
		id: 'flags',
		title: 'Flag Finder',
		short: 'Flags',
		blurb: 'See a flag, then find its country on the map.',
		prompt: 'flag',
		answer: 'map',
		skill: 'flag',
		tag: 'Map',
		color: '#f6c454'
	},
	name: {
		id: 'name',
		title: 'Name It',
		short: 'Name it',
		blurb: 'A country lights up on the globe. Type its name.',
		prompt: 'highlight',
		answer: 'type-name',
		skill: 'loc',
		tag: 'Typing',
		color: '#5eead4'
	},
	capitalType: {
		id: 'capitalType',
		title: 'Capital Recall',
		short: 'Recall',
		blurb: 'We show a country. You type its capital from memory.',
		prompt: 'country',
		answer: 'type-capital',
		skill: 'cap',
		tag: 'Typing',
		color: '#fda4af'
	},
	flagChoice: {
		id: 'flagChoice',
		title: 'Flag Frenzy',
		short: 'Frenzy',
		blurb: 'Rapid-fire flags with four options each. Fast and furious.',
		prompt: 'flag',
		answer: 'choice',
		skill: 'flag',
		tag: 'Quick',
		color: '#fdba74'
	},
	shapes: {
		id: 'shapes',
		title: 'Silhouettes',
		short: 'Shapes',
		blurb: 'Recognise a country from its outline alone.',
		prompt: 'shape',
		answer: 'choice',
		skill: 'loc',
		tag: 'Quick',
		color: '#86efac'
	}
};

export const MODE_ORDER = ['find', 'capitals', 'flags', 'name', 'capitalType', 'flagChoice', 'shapes'];

export const REGIONS = [
	{ id: 'world', label: 'World', short: 'World' },
	{ id: 'Africa', label: 'Africa', short: 'Africa' },
	{ id: 'Asia', label: 'Asia', short: 'Asia' },
	{ id: 'Europe', label: 'Europe', short: 'Europe' },
	{ id: 'North America', label: 'North America', short: 'N. America' },
	{ id: 'South America', label: 'South America', short: 'S. America' },
	{ id: 'Oceania', label: 'Oceania', short: 'Oceania' }
];

export const RULES = {
	classic: { id: 'classic', title: 'Classic', blurb: 'A set number of questions, three tries each.' },
	timed: { id: 'timed', title: 'Time Attack', blurb: 'Race the clock. Wrong answers cost 3 seconds.' },
	survival: { id: 'survival', title: 'Survival', blurb: 'Keep going until you run out of lives.' }
};

export const LENGTHS = [10, 20, 0];
export const DURATIONS = [60, 120];
export const LIVES = 3;

/** Shapes smaller than this (km²) make poor silhouettes. */
const MIN_SHAPE_AREA = 1800;

/**
 * @param {import('../data/world.js').Country} c
 * @param {string} modeId
 */
export function eligible(c, modeId) {
	const m = MODES[modeId];
	if (!c.continent) return false;
	if (m.skill === 'cap' && !c.capital.length) return false;
	if (m.skill === 'flag' && (!c.flag || c.flagShared)) return false;
	if (m.prompt === 'shape' && (!c.shape || (c.area ?? 0) < MIN_SHAPE_AREA)) return false;
	if (m.prompt === 'highlight' && !c.shape && !c.sovereign) return false;
	return true;
}

/**
 * @param {import('../data/world.js').Country[]} countries
 * @param {{ mode: string, region: string, territories?: boolean }} opts
 */
export function buildPool(countries, { mode, region, territories = false }) {
	return countries.filter(
		(c) =>
			eligible(c, mode) &&
			(territories || c.sovereign) &&
			(region === 'world' || c.continent === region)
	);
}

/** Ten mixed questions, identical for everyone on a given day. */
export function dailyQuestions(countries, key) {
	const rand = rngFrom(`geoquest-daily:${key}`);
	const pool = countries.filter((c) => c.sovereign && c.continent && c.flag && c.shape);
	const picks = shuffle(pool, rand).slice(0, 10);
	const modes = shuffle(
		['find', 'find', 'find', 'capitals', 'capitals', 'flags', 'flags', 'name', 'flagChoice', 'shapes'],
		rand
	);
	return picks.map((c, i) => {
		let mode = modes[i];
		if (!eligible(c, mode)) mode = 'find';
		return { c, mode };
	});
}

/**
 * Four options: the answer plus look-alikes from the same neighbourhood.
 * @param {import('../data/world.js').Country} answer
 * @param {import('../data/world.js').Country[]} countries
 * @param {string} modeId
 * @param {() => number} rand
 */
export function makeChoices(answer, countries, modeId, rand) {
	const twins = new Set(answer.flagTwins ?? []);
	const ok = (/** @type {import('../data/world.js').Country} */ c) =>
		c.id !== answer.id && !twins.has(c.id) && c.sovereign && eligible(c, modeId);
	const near = shuffle(
		countries.filter((c) => ok(c) && c.subregion === answer.subregion),
		rand
	);
	const mid = shuffle(
		countries.filter((c) => ok(c) && c.continent === answer.continent && c.subregion !== answer.subregion),
		rand
	);
	const far = shuffle(
		countries.filter((c) => ok(c) && c.continent !== answer.continent),
		rand
	);
	const picks = [...near.slice(0, 2), ...mid, ...far].slice(0, 3);
	return shuffle([answer, ...picks], rand);
}

/** Stable key for personal bests. */
export function bestKey(config) {
	if (config.daily) return 'daily';
	if (config.ids) return null;
	const extra =
		config.rules === 'classic' ? config.length || 'all' : config.rules === 'timed' ? config.duration : 'lives';
	return [config.mode, config.region, config.rules, extra, config.territories ? 't' : 's'].join('|');
}

/** Human description of a game config, e.g. "Europe · Classic · 20". */
export function describe(config) {
	if (config.daily) return 'Daily Challenge';
	const region = REGIONS.find((r) => r.id === config.region)?.label ?? 'Custom';
	const rules = RULES[config.rules]?.title ?? '';
	const extra =
		config.rules === 'classic'
			? config.length
				? `${config.length} questions`
				: 'All countries'
			: config.rules === 'timed'
				? `${config.duration}s`
				: '';
	return [config.ids ? 'Practice' : region, rules, extra].filter(Boolean).join(' · ');
}
