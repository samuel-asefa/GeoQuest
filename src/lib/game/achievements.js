import Footprints from '@lucide/svelte/icons/footprints';
import Gem from '@lucide/svelte/icons/gem';
import Flame from '@lucide/svelte/icons/flame';
import Zap from '@lucide/svelte/icons/zap';
import Plane from '@lucide/svelte/icons/plane';
import MapIcon from '@lucide/svelte/icons/map';
import Mountain from '@lucide/svelte/icons/mountain';
import Earth from '@lucide/svelte/icons/earth';
import Timer from '@lucide/svelte/icons/timer';
import Heart from '@lucide/svelte/icons/heart';
import Keyboard from '@lucide/svelte/icons/keyboard';
import Flag from '@lucide/svelte/icons/flag';
import EyeOff from '@lucide/svelte/icons/eye-off';
import CalendarCheck from '@lucide/svelte/icons/calendar-check';
import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
import Sun from '@lucide/svelte/icons/sun';
import TrendingUp from '@lucide/svelte/icons/trending-up';
import ChartLine from '@lucide/svelte/icons/chart-line';
import Compass from '@lucide/svelte/icons/compass';
import Brain from '@lucide/svelte/icons/brain';
import Sparkles from '@lucide/svelte/icons/sparkles';
import Moon from '@lucide/svelte/icons/moon';
import Swords from '@lucide/svelte/icons/swords';
import Crown from '@lucide/svelte/icons/crown';
import { MODES, MODE_ORDER } from './modes.js';

/**
 * @typedef {{ type: 'game' | 'hl' | 'explore', s?: any, p: any, mastered: number }} AchievementContext
 * @typedef {{ id: string, title: string, desc: string, icon: any, check: (ctx: AchievementContext) => boolean }} Achievement
 */

const game = (/** @type {AchievementContext} */ ctx) => (ctx.type === 'game' ? ctx.s : null);

/** @type {Achievement[]} */
export const ACHIEVEMENTS = [
	{
		id: 'first-game',
		title: 'First Steps',
		desc: 'Finish your first game.',
		icon: Footprints,
		check: (c) => !!game(c)
	},
	{
		id: 'grade-s',
		title: 'S-Rank',
		desc: 'Earn an S grade in a game of 10+ questions.',
		icon: Crown,
		check: (c) => game(c)?.grade === 'S' && game(c).answered >= 10
	},
	{
		id: 'flawless',
		title: 'Flawless',
		desc: 'Finish a Classic game of 10+ with every answer right first time.',
		icon: Gem,
		check: (c) => {
			const s = game(c);
			return !!s && s.config.rules === 'classic' && s.answered >= 10 && s.firstTry === s.answered;
		}
	},
	{
		id: 'streak-10',
		title: 'On Fire',
		desc: 'Answer 10 in a row without a mistake.',
		icon: Flame,
		check: (c) => (game(c)?.bestStreak ?? 0) >= 10
	},
	{
		id: 'streak-25',
		title: 'Unstoppable',
		desc: 'Answer 25 in a row without a mistake.',
		icon: Zap,
		check: (c) => (game(c)?.bestStreak ?? 0) >= 25
	},
	{
		id: 'correct-100',
		title: 'Globetrotter',
		desc: 'Get 100 answers right in total.',
		icon: Plane,
		check: (c) => c.p.correct >= 100
	},
	{
		id: 'correct-500',
		title: 'Cartographer',
		desc: 'Get 500 answers right in total.',
		icon: MapIcon,
		check: (c) => c.p.correct >= 500
	},
	{
		id: 'continental',
		title: 'Continental',
		desc: 'Clear every country of one continent in a single game.',
		icon: Mountain,
		check: (c) => {
			const s = game(c);
			return !!s && !s.quit && s.config.rules === 'classic' && !s.config.length && s.config.region !== 'world';
		}
	},
	{
		id: 'world-tour',
		title: 'World Tour',
		desc: 'Clear an all-countries World game.',
		icon: Earth,
		check: (c) => {
			const s = game(c);
			return !!s && !s.quit && s.config.rules === 'classic' && !s.config.length && s.config.region === 'world';
		}
	},
	{
		id: 'speed-demon',
		title: 'Speed Demon',
		desc: 'Get 20 right in a 60-second Time Attack.',
		icon: Timer,
		check: (c) => {
			const s = game(c);
			return !!s && s.config.rules === 'timed' && s.config.duration === 60 && s.correct >= 20;
		}
	},
	{
		id: 'survivor',
		title: 'Survivor',
		desc: 'Get 30 right in one Survival run.',
		icon: Heart,
		check: (c) => {
			const s = game(c);
			return !!s && s.config.rules === 'survival' && s.correct >= 30;
		}
	},
	{
		id: 'wordsmith',
		title: 'Wordsmith',
		desc: 'Type 25 correct answers in one game.',
		icon: Keyboard,
		check: (c) =>
			(game(c)?.results ?? []).filter(
				(/** @type {any} */ r) => r.outcome > 0 && MODES[r.mode]?.answer.startsWith('type')
			).length >= 25
	},
	{
		id: 'vexillologist',
		title: 'Vexillologist',
		desc: 'Get 20 flags right first time in one game.',
		icon: Flag,
		check: (c) =>
			(game(c)?.results ?? []).filter(
				(/** @type {any} */ r) => r.outcome === 1 && MODES[r.mode]?.skill === 'flag'
			).length >= 20
	},
	{
		id: 'purist',
		title: 'Purist',
		desc: 'Finish 20+ questions with no hints or skips.',
		icon: EyeOff,
		check: (c) => {
			const s = game(c);
			return (
				!!s &&
				s.answered >= 20 &&
				s.results.every((/** @type {any} */ r) => !r.hints && !r.skipped)
			);
		}
	},
	{
		id: 'daily-1',
		title: 'Daily Habit',
		desc: 'Complete a Daily Challenge.',
		icon: CalendarCheck,
		check: (c) => !!game(c)?.config.daily
	},
	{
		id: 'daily-7',
		title: 'Week Streak',
		desc: 'Complete the Daily Challenge 7 days running.',
		icon: CalendarHeart,
		check: (c) => c.p.daily.streak >= 7
	},
	{
		id: 'daily-perfect',
		title: 'Perfect Day',
		desc: 'Get all ten daily questions right first time.',
		icon: Sun,
		check: (c) => {
			const s = game(c);
			return !!s?.config.daily && s.firstTry === s.answered && s.answered >= 10;
		}
	},
	{
		id: 'hl-10',
		title: 'Number Cruncher',
		desc: 'Reach a streak of 10 in Higher or Lower.',
		icon: TrendingUp,
		check: (c) => c.type === 'hl' && c.s.streak >= 10
	},
	{
		id: 'hl-25',
		title: 'Statistician',
		desc: 'Reach a streak of 25 in Higher or Lower.',
		icon: ChartLine,
		check: (c) => c.type === 'hl' && c.s.streak >= 25
	},
	{
		id: 'explorer',
		title: 'Explorer',
		desc: 'Look up 50 countries in the Atlas.',
		icon: Compass,
		check: (c) => c.p.explored.length >= 50
	},
	{
		id: 'mastery-50',
		title: 'Know-it-all',
		desc: 'Master 50 countries.',
		icon: Brain,
		check: (c) => c.mastered >= 50
	},
	{
		id: 'all-modes',
		title: 'Renaissance',
		desc: 'Play every game mode at least once.',
		icon: Sparkles,
		check: (c) => MODE_ORDER.every((m) => c.p.modes[m])
	},
	{
		id: 'night-owl',
		title: 'Night Owl',
		desc: 'Finish a game between midnight and 4 am.',
		icon: Moon,
		check: (c) => !!game(c) && new Date().getHours() < 4
	},
	{
		id: 'challenger',
		title: 'Challenger',
		desc: "Beat a friend's challenge score.",
		icon: Swords,
		check: (c) => {
			const s = game(c);
			return !!s?.challenge && s.score > s.challenge.score;
		}
	}
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));
