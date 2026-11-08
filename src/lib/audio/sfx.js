import { settings } from '../state/settings.svelte.js';

/** Tiny synthesized sound effects — no audio files to download. */

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let master = null;

function audio() {
	if (!settings.sound || typeof window === 'undefined') return null;
	if (!ctx) {
		const AC = window.AudioContext ?? /** @type {any} */ (window).webkitAudioContext;
		if (!AC) return null;
		ctx = new AC();
		master = ctx.createGain();
		const comp = ctx.createDynamicsCompressor();
		master.connect(comp).connect(ctx.destination);
	}
	if (ctx.state === 'suspended') ctx.resume();
	/** @type {GainNode} */ (master).gain.value = settings.volume * 0.55;
	return ctx;
}

/**
 * @param {number} freq
 * @param {{ at?: number, dur?: number, type?: OscillatorType, gain?: number, slide?: number, attack?: number }} [o]
 */
function tone(freq, { at = 0, dur = 0.16, type = 'sine', gain = 0.25, slide, attack = 0.006 } = {}) {
	const a = audio();
	if (!a || !master) return;
	const t = a.currentTime + at;
	const osc = a.createOscillator();
	const g = a.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freq, t);
	if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(gain, t + attack);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	osc.connect(g).connect(master);
	osc.start(t);
	osc.stop(t + dur + 0.05);
}

function noise({ at = 0, dur = 0.3, gain = 0.08, from = 400, to = 2400 } = {}) {
	const a = audio();
	if (!a || !master) return;
	const t = a.currentTime + at;
	const len = Math.floor(a.sampleRate * dur);
	const buf = a.createBuffer(1, len, a.sampleRate);
	const data = buf.getChannelData(0);
	for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
	const src = a.createBufferSource();
	src.buffer = buf;
	const bp = a.createBiquadFilter();
	bp.type = 'bandpass';
	bp.Q.value = 1.2;
	bp.frequency.setValueAtTime(from, t);
	bp.frequency.exponentialRampToValueAtTime(to, t + dur);
	const g = a.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.4);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	src.connect(bp).connect(g).connect(master);
	src.start(t);
	src.stop(t + dur);
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export const sfx = {
	/** @param {number} [streak] pitch climbs with the streak */
	correct(streak = 0) {
		const step = Math.min(streak, 14);
		const root = NOTE(76 + Math.floor(step / 2));
		tone(root, { dur: 0.12, type: 'triangle', gain: 0.22 });
		tone(root * 1.5, { at: 0.07, dur: 0.26, type: 'triangle', gain: 0.2 });
		tone(root * 2, { at: 0.07, dur: 0.18, type: 'sine', gain: 0.06 });
	},
	wrong() {
		tone(196, { dur: 0.2, type: 'sawtooth', gain: 0.07, slide: 120 });
		tone(147, { at: 0.03, dur: 0.24, type: 'square', gain: 0.035, slide: 90 });
	},
	miss() {
		tone(NOTE(67), { dur: 0.18, type: 'triangle', gain: 0.16 });
		tone(NOTE(63), { at: 0.15, dur: 0.34, type: 'triangle', gain: 0.15 });
	},
	streak() {
		[72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), { at: i * 0.055, dur: 0.2, type: 'triangle', gain: 0.15 }));
	},
	click() {
		tone(1320, { dur: 0.035, type: 'sine', gain: 0.05 });
	},
	tick() {
		tone(1600, { dur: 0.03, type: 'square', gain: 0.03 });
	},
	hint() {
		tone(NOTE(81), { dur: 0.1, type: 'sine', gain: 0.1 });
		tone(NOTE(88), { at: 0.08, dur: 0.2, type: 'sine', gain: 0.08 });
	},
	whoosh() {
		noise({ dur: 0.45, gain: 0.05 });
	},
	start() {
		noise({ dur: 0.6, gain: 0.04, from: 300, to: 3000 });
		[60, 67, 72].forEach((n, i) => tone(NOTE(n), { at: 0.1 + i * 0.08, dur: 0.3, type: 'triangle', gain: 0.12 }));
	},
	/** @param {boolean} good */
	finish(good) {
		const seq = good ? [72, 76, 79, 84, 88] : [67, 71, 74];
		seq.forEach((n, i) => tone(NOTE(n), { at: i * 0.09, dur: 0.38, type: 'triangle', gain: 0.14 }));
		if (good) tone(NOTE(96), { at: 0.5, dur: 0.6, type: 'sine', gain: 0.05 });
	},
	unlock() {
		[84, 88, 91, 96].forEach((n, i) => tone(NOTE(n), { at: i * 0.07, dur: 0.3, type: 'sine', gain: 0.1 }));
	}
};

/** @param {number | number[]} pattern */
export function buzz(pattern) {
	if (settings.haptics && typeof navigator !== 'undefined') navigator.vibrate?.(pattern);
}
