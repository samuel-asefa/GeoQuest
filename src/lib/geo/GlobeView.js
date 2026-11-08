import {
	geoOrthographic,
	geoNaturalEarth1,
	geoPath,
	geoGraticule10,
	geoContains,
	geoBounds,
	geoDistance,
	geoInterpolate,
	geoCentroid
} from 'd3-geo';
import { MAP } from './palette.js';

/**
 * Canvas renderer + controller for the interactive globe / flat map.
 * Framework-agnostic: Globe.svelte owns one instance and feeds it style updates.
 */

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;
const SPHERE = { type: 'Sphere' };
const GRATICULE = geoGraticule10();
const TWEEN_MS = 340;
const STAR_TILE = 640;
const FONT = '"Geist Variable", ui-sans-serif, system-ui, sans-serif';

const unitBounds = geoPath(geoNaturalEarth1().scale(1).translate([0, 0])).bounds(SPHERE);
const UNIT_W = unitBounds[1][0] - unitBounds[0][0];
const UNIT_H = unitBounds[1][1] - unitBounds[0][1];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** @type {Map<string, number[]>} */
const rgbCache = new Map();
/** @param {string} color */
function rgb(color) {
	let v = rgbCache.get(color);
	if (v) return v;
	if (color.startsWith('#')) {
		let h = color.slice(1);
		if (h.length === 3) h = [...h].map((c) => c + c).join('');
		const n = parseInt(h.slice(0, 6), 16);
		v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	} else {
		const m = color.match(/[\d.]+/g) ?? ['0', '0', '0'];
		v = [+m[0], +m[1], +m[2]];
	}
	rgbCache.set(color, v);
	return v;
}
const css = (/** @type {number[]} */ [r, g, b], a = 1) =>
	a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
const mix = (/** @type {number[]} */ a, /** @type {number[]} */ b, t) => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t)
];

function inBounds([x, y], [[w, s], [e, n]], pad = 0.25) {
	if (y < s - pad || y > n + pad) return false;
	return w <= e ? x >= w - pad && x <= e + pad : x >= w - pad || x <= e + pad;
}

function eachPoint(geometry, fn) {
	const c = geometry.coordinates;
	if (geometry.type === 'Polygon') for (const ring of c) for (const p of ring) fn(p);
	else if (geometry.type === 'MultiPolygon')
		for (const poly of c) for (const ring of poly) for (const p of ring) fn(p);
}

/** Centre + angular radius of a cap that contains the shape (for back-face culling). */
function boundingCap(f) {
	const c = geoCentroid(f);
	let r = 0;
	eachPoint(f.geometry, (p) => {
		const d = geoDistance(c, p);
		if (d > r) r = d;
	});
	return { c, r };
}

export function boundsCenter([[w, s], [e, n]]) {
	if (e < w) e += 360;
	return [wrap((w + e) / 2), (s + n) / 2];
}

function makeStarTile(size, dpr) {
	const c = document.createElement('canvas');
	c.width = c.height = Math.round(size * dpr);
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	g.scale(dpr, dpr);
	let seed = 11;
	const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
	for (let i = 0; i < 210; i++) {
		const x = rand() * size;
		const y = rand() * size;
		const r = Math.pow(rand(), 3) * 1.2 + 0.25;
		const a = 0.12 + rand() * 0.6;
		const tint = rand();
		g.fillStyle =
			tint < 0.12
				? `rgba(255,222,175,${a})`
				: tint < 0.32
					? `rgba(170,200,255,${a})`
					: `rgba(236,241,255,${a})`;
		g.beginPath();
		g.arc(x, y, r, 0, Math.PI * 2);
		g.fill();
		if (r > 1.1) {
			g.fillStyle = `rgba(170,205,255,${a * 0.1})`;
			g.beginPath();
			g.arc(x, y, r * 4.5, 0, Math.PI * 2);
			g.fill();
		}
	}
	return c;
}

/**
 * @typedef {object} GlobeStyle
 * @property {Map<string,string>|null} [fills]      per-country fill colours
 * @property {Set<string>|null} [active]            countries in play (others are dimmed)
 * @property {string|null} [highlight]              pulsing country
 * @property {string|null} [highlightColor]
 * @property {Set<string>|null} [secondary]         outlined countries (neighbours, pairs…)
 * @property {string|null} [secondaryColor]
 * @property {Map<string,string>|'all'|null} [labels]
 * @property {'all'|'active'|'none'} [pickable]
 * @property {'all'|'active'|'none'} [markers]      which small countries get a dot
 */

/** @type {Required<GlobeStyle>} */
const DEFAULT_STYLE = {
	fills: null,
	active: null,
	highlight: null,
	highlightColor: null,
	secondary: null,
	secondaryColor: null,
	labels: null,
	pickable: 'all',
	markers: 'active'
};

export class GlobeView {
	/**
	 * @param {HTMLCanvasElement} canvas
	 * @param {import('../data/world.js').World} world
	 * @param {{ mode?: 'globe'|'flat', onPick?: (id: string|null, pt: {x:number,y:number}) => void, onHover?: (id: string|null, pt: {x:number,y:number}) => void, onInteract?: () => void }} [opts]
	 */
	constructor(canvas, world, opts = {}) {
		this.canvas = canvas;
		this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
		this.world = world;
		this.opts = opts;
		/** @type {'globe'|'flat'} */
		this.mode = opts.mode ?? 'globe';

		// Start facing the viewer's part of the world.
		const tzHours = -new Date().getTimezoneOffset() / 60;
		this.lon = clamp(tzHours * 15, -165, 165);
		this.lat = 14;
		this.k = 0.62;

		this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
		this.cur = { ...this.insets };

		/** @type {Required<GlobeStyle>} */
		this.style = { ...DEFAULT_STYLE };
		this.colors = new Map();
		this.tweenUntil = 0;
		this.hoverId = /** @type {string|null} */ (null);
		this.hoverPos = { x: 0, y: 0, cx: 0, cy: 0 };
		this.hoverDirty = false;
		this.pulses = /** @type {any[]} */ ([]);
		this.flashes = /** @type {any[]} */ ([]);
		this.markerHits = /** @type {{id:string,x:number,y:number}[]} */ ([]);
		this.anim = /** @type {any} */ (null);
		this.inertia = /** @type {any} */ (null);
		this.transition = /** @type {any} */ (null);
		this.zoomTarget = /** @type {number|null} */ (null);
		this.zoomAnchor = [0, 0];
		this.drag = /** @type {any} */ (null);
		this.pinch = /** @type {any} */ (null);
		this.pointers = new Map();
		this.autoRotate = false;
		this.reduced = false;
		this.lastInteract = 0;
		this.dirty = true;
		this.lastT = 0;
		this.frameAlpha = 1;

		this.ortho = geoOrthographic().clipAngle(90).precision(0.7);
		this.flat = geoNaturalEarth1().precision(0.7);
		this.path = geoPath().context(this.ctx);

		this.prepare();
		this.bind();
		this.resize();
		this.setStyle({});

		this.loop = this.loop.bind(this);
		this.raf = requestAnimationFrame(this.loop);

		// Intro: swing in from far away.
		this.flyTo({ lon: this.lon + 25, lat: 12, k: 1 }, { duration: 2200 });
	}

	// ------------------------------------------------------------ setup

	prepare() {
		const { world } = this;
		this.items = [];
		this.byId = new Map();
		for (const c of world.countries) {
			const f = world.featureById.get(c.id) ?? null;
			const item = {
				id: c.id,
				c,
				f,
				bounds: f ? geoBounds(f) : null,
				cap: f ? boundingCap(f) : { c: c.label, r: 0 },
				label: c.label,
				size: c.bbox ? Math.max(geoDistance(c.bbox[0], c.bbox[1]), 0.002) : 0
			};
			this.items.push(item);
			this.byId.set(c.id, item);
		}
		for (const f of world.features) {
			if (this.byId.has(f.id)) continue;
			const item = { id: f.id, c: null, f, bounds: geoBounds(f), cap: boundingCap(f), label: geoCentroid(f), size: 0.05 };
			this.items.push(item);
			this.byId.set(f.id, item);
		}
		// Paint large shapes first so enclaves land on top; pick small shapes first.
		this.items.sort((a, b) => (b.c?.area ?? 0) - (a.c?.area ?? 0));
		this.pickOrder = [...this.items].reverse();
	}

	bind() {
		const c = this.canvas;
		c.addEventListener('pointerdown', this.onDown);
		c.addEventListener('pointermove', this.onMove);
		c.addEventListener('pointerup', this.onUp);
		c.addEventListener('pointercancel', this.onUp);
		c.addEventListener('pointerleave', this.onLeave);
		c.addEventListener('wheel', this.onWheel, { passive: false });
		c.addEventListener('dblclick', this.onDblClick);
		this.ro = new ResizeObserver(() => this.resize());
		this.ro.observe(c);
		document.fonts?.ready.then(() => (this.dirty = true));
	}

	destroy() {
		cancelAnimationFrame(this.raf);
		const c = this.canvas;
		c.removeEventListener('pointerdown', this.onDown);
		c.removeEventListener('pointermove', this.onMove);
		c.removeEventListener('pointerup', this.onUp);
		c.removeEventListener('pointercancel', this.onUp);
		c.removeEventListener('pointerleave', this.onLeave);
		c.removeEventListener('wheel', this.onWheel);
		c.removeEventListener('dblclick', this.onDblClick);
		this.ro?.disconnect();
	}

	resize() {
		const r = this.canvas.getBoundingClientRect();
		this.w = Math.max(1, r.width);
		this.h = Math.max(1, r.height);
		let dpr = Math.min(window.devicePixelRatio || 1, 2);
		// keep very large screens fast
		const maxPixels = 7_000_000;
		if (this.w * this.h * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (this.w * this.h));
		this.dpr = dpr;
		this.canvas.width = Math.round(this.w * dpr);
		this.canvas.height = Math.round(this.h * dpr);
		if (!this.stars || this.starsDpr !== dpr) {
			this.stars = makeStarTile(STAR_TILE, dpr);
			this.starsDpr = dpr;
		}
		this.dirty = true;
	}

	// ------------------------------------------------------------ public API

	/** @param {GlobeStyle} style */
	setStyle(style) {
		this.style = { ...DEFAULT_STYLE, ...style };
		const now = performance.now();
		for (const it of this.items) {
			const target = this.targetColor(it);
			const cs = this.colors.get(it.id);
			if (!cs) {
				const v = rgb(target);
				this.colors.set(it.id, { from: v, to: v, key: target, css: css(v), t0: -1e9 });
				continue;
			}
			if (cs.key === target) continue;
			const t = clamp((now - cs.t0) / TWEEN_MS, 0, 1);
			cs.from = mix(cs.from, cs.to, easeOut(t));
			cs.to = rgb(target);
			cs.key = target;
			cs.css = css(cs.to);
			cs.t0 = this.reduced ? -1e9 : now;
			this.tweenUntil = now + TWEEN_MS;
		}
		if (this.hoverId && !this.canPick(this.hoverId)) this.setHover(null);
		this.dirty = true;
	}

	/** @param {{top?:number,right?:number,bottom?:number,left?:number}} insets */
	setInsets(insets) {
		this.insets = { top: 0, right: 0, bottom: 0, left: 0, ...insets };
		this.dirty = true;
	}

	/** @param {'globe'|'flat'} mode */
	setMode(mode) {
		const target = this.transition ? this.transition.to : this.mode;
		if (mode === target) return;
		const vp = this.viewport();
		// keep roughly the same ground resolution across projections
		const pxPerRad = this.mode === 'globe' ? this.baseR(vp) * this.k : this.baseS(vp) * this.k * 0.87;
		let nextK = mode === 'globe' ? pxPerRad / this.baseR(vp) : pxPerRad / (this.baseS(vp) * 0.87);
		// Zoomed out on one view → zoomed out on the other; otherwise keep the same detail.
		if (this.mode === 'globe' && this.k <= 1.35) nextK = 1;
		if (this.mode === 'flat' && this.k <= 2.4) nextK = 1;
		const [lo, hi] = this.kLimits(mode);
		this.anim = null;
		this.inertia = null;
		this.zoomTarget = null;
		const apply = () => {
			this.mode = mode;
			this.k = clamp(nextK, mode === 'globe' ? 1 : lo, hi);
			if (mode === 'globe') this.lat = clamp(this.lat, -60, 60);
			else this.syncFlat();
		};
		if (this.reduced) {
			apply();
			this.dirty = true;
			return;
		}
		this.transition = { from: this.mode, to: mode, t0: performance.now(), dur: 680, apply, applied: false };
	}

	setAutoRotate(on) {
		this.autoRotate = !!on;
	}

	setReducedMotion(on) {
		this.reduced = !!on;
	}

	/**
	 * Animate to a view.
	 * @param {{lon:number, lat:number, k:number}} to
	 * @param {{duration?: number}} [opts]
	 */
	flyTo(to, opts = {}) {
		this.inertia = null;
		this.zoomTarget = null;
		const mode = this.transition ? this.transition.to : this.mode;
		const [lo, hi] = this.kLimits(mode);
		const target = { lon: wrap(to.lon), lat: clamp(to.lat, -80, 80), k: clamp(to.k, lo, hi) };
		const from = { lon: this.lon, lat: this.lat, k: this.k };
		const dist = geoDistance([from.lon, from.lat], [target.lon, target.lat]) * DEG;
		const zoomDelta = Math.abs(Math.log(target.k / from.k));
		const duration = this.reduced
			? 0
			: (opts.duration ?? clamp(420 + dist * 6 + zoomDelta * 160, 520, 1800));
		const kmax = Math.max(from.k, target.k);
		const bump = kmax > 1.25 ? clamp(dist / 90, 0, 1) * (1 - 1 / kmax) * 0.82 : 0;
		let dLon = target.lon - from.lon;
		if (dLon > 180) dLon -= 360;
		if (dLon < -180) dLon += 360;
		return new Promise((resolve) => {
			this.anim?.resolve();
			this.anim = {
				t0: performance.now(),
				duration,
				from,
				to: target,
				dLon,
				bump,
				interp: geoInterpolate([from.lon, from.lat], [target.lon, target.lat]),
				resolve
			};
			this.dirty = true;
		});
	}

	/**
	 * Frame a country.
	 * @param {string} id
	 * @param {{fill?: number, maxK?: number, minK?: number}} [opts]
	 */
	flyToCountry(id, opts = {}) {
		const it = this.byId.get(id);
		if (!it) return Promise.resolve();
		const c = it.c;
		const b = c?.bbox ?? [
			[it.label[0] - 1.2, it.label[1] - 1.2],
			[it.label[0] + 1.2, it.label[1] + 1.2]
		];
		return this.flyTo(this.viewForBounds(b, opts));
	}

	/**
	 * Frame several countries at once.
	 * @param {string[]} ids
	 * @param {{fill?: number, maxK?: number, minK?: number}} [opts]
	 */
	fitIds(ids, opts = {}) {
		if (ids.length <= 3) {
			const b = this.boundsFor(ids);
			if (!b) return Promise.resolve();
			return this.flyTo(this.viewForBounds(b, { fill: 0.8, ...opts }));
		}
		// Many countries: centre on their middle and frame most of them, so one sprawling
		// outlier (Russia in Europe, Greenland in North America) doesn't skew the view.
		const pts = ids.map((id) => this.byId.get(id)?.label).filter(Boolean);
		if (!pts.length) return Promise.resolve();
		const center = geoCentroid({ type: 'MultiPoint', coordinates: pts });
		const ds = pts.map((p) => geoDistance(center, p)).sort((a, b) => a - b);
		const r = Math.min(1.45, ds[Math.floor(0.9 * (ds.length - 1))] + 0.07);
		const rDeg = r * DEG;
		const latSpan = Math.min(80, rDeg);
		const lonSpan = Math.min(179, rDeg / Math.max(0.25, Math.cos(center[1] * RAD)));
		const b = /** @type {[[number, number], [number, number]]} */ ([
			[center[0] - lonSpan, center[1] - latSpan],
			[center[0] + lonSpan, center[1] + latSpan]
		]);
		const fill = opts.fill ?? 0.8;
		const target = this.viewForBounds(b, { ...opts, fill });
		target.lon = center[0];
		target.lat = clamp(center[1], -70, 78);
		return this.flyTo(target);
	}

	/** @param {string[]} ids */
	boundsFor(ids) {
		const pts = [];
		for (const id of ids) {
			const it = this.byId.get(id);
			if (!it) continue;
			if (it.c?.bbox) pts.push(it.c.bbox[0], it.c.bbox[1], [it.c.bbox[0][0], it.c.bbox[1][1]], [it.c.bbox[1][0], it.c.bbox[0][1]]);
			else pts.push(it.label);
		}
		if (!pts.length) return null;
		return geoBounds({ type: 'MultiPoint', coordinates: pts });
	}

	/** Zoomed-out view centred on the current longitude. */
	home(opts = {}) {
		const mode = this.transition ? this.transition.to : this.mode;
		return this.flyTo({ lon: this.lon, lat: mode === 'globe' ? 12 : 8, k: 1 }, opts);
	}

	zoomBy(factor) {
		const vp = this.viewport();
		this.anim = null;
		const [lo, hi] = this.kLimits();
		this.zoomTarget = clamp((this.zoomTarget ?? this.k) * factor, lo, hi);
		this.zoomAnchor = [vp.cx, vp.cy];
		this.lastInteract = performance.now();
		this.dirty = true;
	}

	panBy(dx, dy) {
		const vp = this.viewport();
		if (this.mode === 'globe') {
			const f = DEG / (this.baseR(vp) * this.k);
			this.lon = wrap(this.lon - dx * f);
			this.lat = clamp(this.lat + dy * f, -88, 88);
		} else {
			const s = this.baseS(vp) * this.k;
			this.lon = wrap(this.lon - (dx / (s * 0.87)) * DEG);
			this.lat = clamp(this.lat + (dy / s) * DEG, -85, 85);
			this.syncFlat();
		}
		this.dirty = true;
	}

	/**
	 * Expanding ring on the map.
	 * @param {string|[number, number]} target country id or [lon, lat]
	 * @param {string} color
	 * @param {{size?: number, duration?: number}} [opts]
	 */
	pulse(target, color, opts = {}) {
		const ll = typeof target === 'string' ? this.byId.get(target)?.label : target;
		if (!ll) return;
		const now = performance.now();
		const duration = opts.duration ?? 1100;
		const size = opts.size ?? 44;
		this.pulses.push({ ll, color: rgb(color), t0: now, duration, size });
		this.pulses.push({ ll, color: rgb(color), t0: now + 160, duration, size: size * 0.7 });
		this.dirty = true;
	}

	/** Temporarily highlight a country (hints). */
	flash(id, color, duration = 1600) {
		this.flashes.push({ id, color: rgb(color), t0: performance.now(), duration });
		this.dirty = true;
	}

	/** Screen position of a country's label point, or null when hidden. */
	screenPoint(id) {
		const it = this.byId.get(id);
		if (!it) return null;
		if (this.mode === 'globe' && geoDistance([this.lon, this.lat], it.label) > Math.PI / 2) return null;
		const p = this.configure()(it.label);
		return p ? { x: p[0], y: p[1] } : null;
	}

	// ------------------------------------------------------------ geometry helpers

	viewport() {
		const i = this.cur;
		const aw = Math.max(80, this.w - i.left - i.right);
		const ah = Math.max(80, this.h - i.top - i.bottom);
		return { left: i.left, top: i.top, aw, ah, cx: i.left + aw / 2, cy: i.top + ah / 2 };
	}

	baseR(vp) {
		return Math.min(vp.aw, vp.ah) * 0.42;
	}

	baseS(vp) {
		return Math.min(vp.aw / UNIT_W, vp.ah / UNIT_H) * 0.95;
	}

	kLimits(mode = this.mode) {
		return mode === 'globe' ? [0.5, 30] : [0.85, 40];
	}

	/** Configure and return the projection for the current view. */
	configure(mode = this.mode) {
		const vp = this.viewport();
		if (mode === 'globe') {
			return this.ortho
				.scale(this.baseR(vp) * this.k)
				.translate([vp.cx, vp.cy])
				.rotate([-this.lon, -this.lat, 0]);
		}
		const p = this.flat
			.scale(this.baseS(vp) * this.k)
			.rotate([-this.lon, 0, 0])
			.translate([vp.cx, vp.cy]);
		const y = /** @type {[number, number]} */ (p([this.lon, this.lat]))[1];
		let ty = vp.cy + (vp.cy - y);
		const top = /** @type {[number, number]} */ (p([this.lon, 90]))[1] - vp.cy + ty;
		const bot = /** @type {[number, number]} */ (p([this.lon, -90]))[1] - vp.cy + ty;
		if (bot - top <= vp.ah) ty += vp.cy - (top + bot) / 2;
		else if (top > vp.top) ty -= top - vp.top;
		else if (bot < vp.top + vp.ah) ty += vp.top + vp.ah - bot;
		return p.translate([vp.cx, ty]);
	}

	/** Keep the stored latitude in sync with the vertically clamped flat map. */
	syncFlat() {
		if (this.mode !== 'flat') return;
		const vp = this.viewport();
		const ll = this.configure('flat').invert?.([vp.cx, vp.cy]);
		if (ll && isFinite(ll[1])) this.lat = ll[1];
	}

	/**
	 * View that fits a lon/lat bounding box.
	 * @param {[[number, number], [number, number]]} b
	 */
	viewForBounds(b, { fill = 0.5, maxK, minK } = {}) {
		let [[w, s], [e, n]] = b;
		if (e < w) e += 360;
		const lon = wrap((w + e) / 2);
		const lat = clamp((s + n) / 2, -70, 78);
		const mode = this.transition ? this.transition.to : this.mode;
		const vp = this.viewport();
		let k;
		if (mode === 'globe') {
			const hw = Math.min(88, ((e - w) / 2) * Math.cos(lat * RAD)) * RAD + 1e-4;
			const hh = Math.min(88, (n - s) / 2) * RAD + 1e-4;
			const R = Math.min((vp.aw * fill) / 2 / Math.sin(hw), (vp.ah * fill) / 2 / Math.sin(hh));
			k = R / this.baseR(vp);
			k = clamp(k, minK ?? 1, maxK ?? 14);
		} else {
			const p = geoNaturalEarth1().scale(1).translate([0, 0]).rotate([-lon, 0]);
			let bw = 0;
			for (const la of [s, lat, n]) {
				const x0 = /** @type {[number, number]} */ (p([w - 360 * (w > lon + 180 ? 1 : 0), la]))[0];
				const x1 = /** @type {[number, number]} */ (p([e > 180 ? e - 360 : e, la]))[0];
				bw = Math.max(bw, Math.abs(x1 - x0));
			}
			const bh = Math.abs(
				/** @type {[number, number]} */ (p([lon, s]))[1] - /** @type {[number, number]} */ (p([lon, n]))[1]
			);
			k = Math.min((vp.aw * fill) / Math.max(bw, 1e-4), (vp.ah * fill) / Math.max(bh, 1e-4)) / this.baseS(vp);
			k = clamp(k, minK ?? 1, maxK ?? 22);
		}
		return { lon, lat, k };
	}

	isActive(id) {
		return !this.style.active || this.style.active.has(id);
	}

	canPick(id) {
		const p = this.style.pickable;
		if (p === 'none') return false;
		if (p === 'active') return this.isActive(id);
		return true;
	}

	targetColor(it) {
		return this.style.fills?.get(it.id) ?? (this.isActive(it.id) ? MAP.land : MAP.landDim);
	}

	colorOf(it, now) {
		const cs = this.colors.get(it.id);
		if (!cs) return MAP.land;
		const t = (now - cs.t0) / TWEEN_MS;
		if (t >= 1) return cs.css;
		return css(mix(cs.from, cs.to, easeOut(clamp(t, 0, 1))));
	}

	/** Country under a screen point. */
	pickAt(x, y, touch = false) {
		if (this.transition || this.style.pickable === 'none') return null;
		let best = null;
		let bestD = touch ? 22 : 11;
		for (const m of this.markerHits) {
			if (!this.canPick(m.id)) continue;
			const d = Math.hypot(m.x - x, m.y - y);
			if (d < bestD) {
				bestD = d;
				best = m.id;
			}
		}
		if (best) return best;
		const p = this.configure();
		if (this.mode === 'globe') {
			const [cx, cy] = p.translate();
			if (Math.hypot(x - cx, y - cy) > p.scale()) return null;
		}
		const ll = p.invert?.([x, y]);
		if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return null;
		if (this.mode === 'flat') {
			const back = p(ll);
			if (!back || Math.hypot(back[0] - x, back[1] - y) > 1) return null;
		}
		for (const it of this.pickOrder) {
			if (!it.f || !this.canPick(it.id) || !inBounds(ll, it.bounds)) continue;
			if (geoContains(it.f, ll)) return it.id;
		}
		return null;
	}

	setHover(id) {
		if (id === this.hoverId) return;
		this.hoverId = id;
		this.canvas.style.cursor = id ? 'pointer' : '';
		this.dirty = true;
	}

	stopMotion() {
		if (this.anim) {
			this.anim.resolve();
			this.anim = null;
		}
		this.inertia = null;
		this.zoomTarget = null;
	}

	zoomAt(factor, x, y) {
		const [lo, hi] = this.kLimits();
		const k2 = clamp(this.k * factor, lo, hi);
		if (k2 === this.k) return;
		const before = this.invertSafe(x, y);
		this.k = k2;
		const after = this.invertSafe(x, y);
		if (before && after) {
			let d = before[0] - after[0];
			if (d > 180) d -= 360;
			if (d < -180) d += 360;
			this.lon = wrap(this.lon + clamp(d, -25, 25));
			this.lat = clamp(this.lat + clamp(before[1] - after[1], -25, 25), -88, 88);
		}
		if (this.mode === 'flat') this.syncFlat();
		this.dirty = true;
	}

	invertSafe(x, y) {
		const p = this.configure();
		if (this.mode === 'globe') {
			const [cx, cy] = p.translate();
			if (Math.hypot(x - cx, y - cy) > p.scale() * 0.98) return null;
		}
		const ll = p.invert?.([x, y]);
		return ll && isFinite(ll[0]) && isFinite(ll[1]) ? ll : null;
	}

	// ------------------------------------------------------------ input

	onDown = (/** @type {PointerEvent} */ e) => {
		if (e.button !== undefined && e.button > 0) return;
		this.canvas.setPointerCapture?.(e.pointerId);
		this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
		this.stopMotion();
		this.lastInteract = performance.now();
		this.opts.onInteract?.();
		if (this.pointers.size === 1) {
			this.drag = {
				x0: e.offsetX,
				y0: e.offsetY,
				x: e.offsetX,
				y: e.offsetY,
				t0: performance.now(),
				moved: false,
				samples: [{ x: e.offsetX, y: e.offsetY, t: performance.now() }],
				touch: e.pointerType === 'touch'
			};
		} else if (this.pointers.size === 2) {
			const [a, b] = [...this.pointers.values()];
			this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
			if (this.drag) this.drag.moved = true;
		}
	};

	onMove = (/** @type {PointerEvent} */ e) => {
		const p = this.pointers.get(e.pointerId);
		if (!p) {
			if (e.pointerType !== 'touch') {
				this.hoverPos = { x: e.offsetX, y: e.offsetY, cx: e.clientX, cy: e.clientY };
				this.hoverDirty = true;
			}
			return;
		}
		p.x = e.offsetX;
		p.y = e.offsetY;
		this.lastInteract = performance.now();
		if (this.pointers.size === 1 && this.drag) {
			const d = this.drag;
			if (!d.moved && Math.hypot(p.x - d.x0, p.y - d.y0) > (d.touch ? 8 : 4)) {
				d.moved = true;
				this.canvas.style.cursor = 'grabbing';
				this.setHover(null);
				this.opts.onHover?.(null, { x: e.clientX, y: e.clientY });
			}
			if (d.moved) {
				this.panBy(p.x - d.x, p.y - d.y);
				d.samples.push({ x: p.x, y: p.y, t: performance.now() });
				if (d.samples.length > 6) d.samples.shift();
			}
			d.x = p.x;
			d.y = p.y;
		} else if (this.pointers.size === 2 && this.pinch) {
			const [a, b] = [...this.pointers.values()];
			const dist = Math.hypot(a.x - b.x, a.y - b.y);
			const mx = (a.x + b.x) / 2;
			const my = (a.y + b.y) / 2;
			this.panBy(mx - this.pinch.mx, my - this.pinch.my);
			if (this.pinch.d > 0) this.zoomAt(dist / this.pinch.d, mx, my);
			this.pinch = { d: dist, mx, my };
		}
	};

	onUp = (/** @type {PointerEvent} */ e) => {
		const d = this.drag;
		const wasPinch = this.pointers.size > 1;
		this.pointers.delete(e.pointerId);
		if (this.pointers.size < 2) this.pinch = null;
		if (this.pointers.size > 0) return;
		this.canvas.style.cursor = this.hoverId ? 'pointer' : '';
		this.drag = null;
		if (!d || wasPinch) return;
		if (!d.moved) {
			if (e.type === 'pointercancel') return;
			const id = this.pickAt(e.offsetX, e.offsetY, d.touch);
			this.opts.onPick?.(id, { x: e.clientX, y: e.clientY });
			return;
		}
		const now = performance.now();
		const s = d.samples;
		const first = s.find((q) => now - q.t < 90) ?? s[s.length - 1];
		const last = s[s.length - 1];
		const dt = Math.max(16, last.t - first.t);
		if (now - last.t < 60 && !this.reduced) {
			this.inertia = { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
		}
	};

	onLeave = () => {
		if (this.pointers.size) return;
		this.setHover(null);
		this.opts.onHover?.(null, { x: 0, y: 0 });
	};

	onWheel = (/** @type {WheelEvent} */ e) => {
		e.preventDefault();
		if (this.anim) this.stopMotion();
		this.inertia = null;
		this.lastInteract = performance.now();
		const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
		const f = Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.011 : 0.0017));
		const [lo, hi] = this.kLimits();
		this.zoomTarget = clamp((this.zoomTarget ?? this.k) * f, lo, hi);
		this.zoomAnchor = [e.offsetX, e.offsetY];
		this.dirty = true;
	};

	onDblClick = (/** @type {MouseEvent} */ e) => {
		const [lo, hi] = this.kLimits();
		this.zoomTarget = clamp(this.k * 2, lo, hi);
		this.zoomAnchor = [e.offsetX, e.offsetY];
	};

	// ------------------------------------------------------------ frame loop

	loop(now) {
		this.raf = requestAnimationFrame(this.loop);
		const dt = Math.min(64, now - (this.lastT || now));
		this.lastT = now;
		let active = this.step(now, dt);
		if (now < this.tweenUntil || this.pulses.length || this.flashes.length || this.style.highlight || (this.style.secondary && this.style.secondary.size <= 4)) active = true;
		if (active || this.dirty) {
			this.dirty = false;
			this.render(now);
		}
	}

	step(now, dt) {
		let active = false;

		for (const key of /** @type {const} */ (['top', 'right', 'bottom', 'left'])) {
			const d = this.insets[key] - this.cur[key];
			if (Math.abs(d) > 0.5) {
				this.cur[key] += this.reduced ? d : d * Math.min(1, dt / 90);
				active = true;
			} else this.cur[key] = this.insets[key];
		}

		if (this.anim) {
			const a = this.anim;
			const t = a.duration ? clamp((now - a.t0) / a.duration, 0, 1) : 1;
			const e = easeInOut(t);
			if (this.mode === 'globe') {
				const [lo, la] = a.interp(e);
				this.lon = lo;
				this.lat = la;
			} else {
				this.lon = wrap(a.from.lon + a.dLon * e);
				this.lat = lerp(a.from.lat, a.to.lat, e);
			}
			const k = Math.exp(lerp(Math.log(a.from.k), Math.log(a.to.k), e));
			this.k = k * (1 - a.bump * Math.sin(Math.PI * e));
			if (this.mode === 'flat') this.syncFlat();
			if (t >= 1) {
				this.anim = null;
				a.resolve();
			}
			active = true;
		} else if (this.zoomTarget != null) {
			const next = lerp(this.k, this.zoomTarget, Math.min(1, dt / 55));
			const done = Math.abs(next - this.zoomTarget) < this.zoomTarget * 0.002;
			this.zoomAt((done ? this.zoomTarget : next) / this.k, this.zoomAnchor[0], this.zoomAnchor[1]);
			if (done) this.zoomTarget = null;
			active = true;
		}

		if (this.inertia && !this.drag) {
			const i = this.inertia;
			this.panBy(i.vx * dt, i.vy * dt);
			const decay = Math.pow(0.9, dt / 16);
			i.vx *= decay;
			i.vy *= decay;
			if (Math.hypot(i.vx, i.vy) < 0.01) this.inertia = null;
			active = true;
		}

		if (
			this.autoRotate &&
			!this.anim &&
			!this.drag &&
			!this.inertia &&
			this.mode === 'globe' &&
			!this.reduced &&
			now - this.lastInteract > 2600
		) {
			this.lon = wrap(this.lon + dt * 0.0042);
			active = true;
		}

		if (this.transition) {
			const tr = this.transition;
			const t = (now - tr.t0) / tr.dur;
			if (t >= 0.5 && !tr.applied) {
				tr.apply();
				tr.applied = true;
			}
			if (t >= 1) this.transition = null;
			active = true;
		}

		if (this.hoverDirty && !this.drag && !this.anim && !this.transition) {
			this.hoverDirty = false;
			const { x, y, cx, cy } = this.hoverPos;
			const id = this.pickAt(x, y);
			this.setHover(id);
			this.opts.onHover?.(id, { x: cx, y: cy });
		}

		const cutoff = now;
		if (this.pulses.length) this.pulses = this.pulses.filter((p) => cutoff - p.t0 < p.duration);
		if (this.flashes.length) this.flashes = this.flashes.filter((f) => cutoff - f.t0 < f.duration);

		return active;
	}

	// ------------------------------------------------------------ drawing

	render(now) {
		const { ctx, w, h, dpr } = this;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);

		let mode = this.mode;
		let alpha = 1;
		let scale = 1;
		if (this.transition) {
			const t = clamp((now - this.transition.t0) / this.transition.dur, 0, 1);
			if (t < 0.5) {
				const p = easeInOut(t / 0.5);
				mode = this.transition.from;
				alpha = 1 - p;
				scale = 1 - 0.12 * p;
			} else {
				const p = easeOut((t - 0.5) / 0.5);
				mode = this.transition.to;
				alpha = p;
				scale = 1.1 - 0.1 * p;
			}
		}

		this.drawStars(mode);

		const vp = this.viewport();
		ctx.save();
		if (scale !== 1) {
			ctx.translate(vp.cx, vp.cy);
			ctx.scale(scale, scale);
			ctx.translate(-vp.cx, -vp.cy);
		}
		ctx.globalAlpha = alpha;
		this.frameAlpha = alpha;

		const p = this.configure(mode);
		const path = this.path.projection(p);
		const globe = mode === 'globe';
		const center = [this.lon, this.lat];
		const R = p.scale();
		const [cx, cy] = p.translate();
		const pxPerRad = globe ? R : R * 0.87;
		const visibleLL = (ll, margin = 0) => !globe || geoDistance(center, ll) < Math.PI / 2 - margin;

		// --- sea
		if (globe) {
			const glow = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.32);
			glow.addColorStop(0, 'rgba(90,160,255,0.34)');
			glow.addColorStop(0.22, 'rgba(70,130,255,0.13)');
			glow.addColorStop(1, 'rgba(60,110,255,0)');
			ctx.fillStyle = glow;
			ctx.beginPath();
			ctx.arc(cx, cy, R * 1.34, 0, Math.PI * 2);
			ctx.fill();

			const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.42, R * 0.05, cx, cy, R);
			sea.addColorStop(0, '#183f74');
			sea.addColorStop(0.55, '#0c2448');
			sea.addColorStop(1, '#061430');
			ctx.fillStyle = sea;
			ctx.beginPath();
			ctx.arc(cx, cy, R, 0, Math.PI * 2);
			ctx.fill();
		} else {
			ctx.beginPath();
			path(SPHERE);
			const sea = ctx.createLinearGradient(0, cy - R * 1.4, 0, cy + R * 1.4);
			sea.addColorStop(0, '#0b1f3f');
			sea.addColorStop(0.5, '#10294f');
			sea.addColorStop(1, '#0a1c3a');
			ctx.fillStyle = sea;
			ctx.fill();
			ctx.strokeStyle = 'rgba(120,170,255,0.28)';
			ctx.lineWidth = 1;
			ctx.stroke();
		}

		ctx.beginPath();
		path(GRATICULE);
		ctx.strokeStyle = MAP.graticule;
		ctx.lineWidth = 0.7;
		ctx.stroke();

		// --- land, batched by colour
		/** @type {Map<string, any[]>} */
		const groups = new Map();
		const visible = [];
		for (const it of this.items) {
			if (!it.f) continue;
			if (globe && geoDistance(center, it.cap.c) - it.cap.r > Math.PI / 2 + 0.02) continue;
			visible.push(it);
			const col = this.colorOf(it, now);
			let g = groups.get(col);
			if (!g) groups.set(col, (g = []));
			g.push(it);
		}
		for (const [col, list] of groups) {
			ctx.beginPath();
			for (const it of list) path(it.f);
			ctx.fillStyle = col;
			ctx.fill();
		}

		const zoomW = clamp(this.k, 1, 8);
		ctx.lineJoin = 'round';
		ctx.beginPath();
		path(this.world.borders);
		ctx.strokeStyle = MAP.border;
		ctx.lineWidth = 0.55 + zoomW * 0.12;
		ctx.stroke();
		ctx.beginPath();
		path(this.world.coast);
		ctx.strokeStyle = MAP.coast;
		ctx.lineWidth = 0.6 + zoomW * 0.05;
		ctx.stroke();

		const drawShape = (it) => {
			ctx.beginPath();
			path(it.f);
		};

		// --- secondary outlines (neighbours, pairs)
		if (this.style.secondary) {
			const col = rgb(this.style.secondaryColor ?? MAP.sky);
			for (const id of this.style.secondary) {
				const it = this.byId.get(id);
				if (!it?.f || !visible.includes(it)) continue;
				drawShape(it);
				ctx.fillStyle = css(col, 0.2);
				ctx.fill();
				ctx.strokeStyle = css(col, 0.95);
				ctx.lineWidth = 1.4;
				ctx.stroke();
			}
		}

		// --- flashes (hints)
		for (const fl of this.flashes) {
			const it = this.byId.get(fl.id);
			if (!it?.f) continue;
			const t = (now - fl.t0) / fl.duration;
			const a = Math.sin(t * Math.PI) * (0.55 + 0.35 * Math.sin(now / 90));
			drawShape(it);
			ctx.fillStyle = css(fl.color, Math.max(0, a));
			ctx.fill();
		}

		// --- hover
		if (this.hoverId && this.canPick(this.hoverId)) {
			const it = this.byId.get(this.hoverId);
			if (it?.f) {
				drawShape(it);
				ctx.fillStyle = 'rgba(255,255,255,0.1)';
				ctx.fill();
				ctx.strokeStyle = MAP.accent;
				ctx.lineWidth = 1.5;
				ctx.stroke();
			}
		}

		// --- highlight (pulsing)
		const hl = this.style.highlight ? this.byId.get(this.style.highlight) : null;
		const beat = 0.5 + 0.5 * Math.sin(now / 230);
		if (hl?.f) {
			const col = rgb(this.style.highlightColor ?? MAP.accent);
			drawShape(hl);
			ctx.fillStyle = css(col, 0.5 + 0.3 * beat);
			ctx.fill();
			ctx.save();
			ctx.shadowColor = css(col, 0.9);
			ctx.shadowBlur = 8 + 12 * beat;
			ctx.strokeStyle = css(col);
			ctx.lineWidth = 1.8;
			ctx.stroke();
			ctx.restore();
		}

		// --- globe shading on top of the land
		if (globe) {
			const shade = ctx.createRadialGradient(cx - R * 0.32, cy - R * 0.38, R * 0.08, cx, cy, R * 1.02);
			shade.addColorStop(0, 'rgba(255,255,255,0.075)');
			shade.addColorStop(0.5, 'rgba(255,255,255,0)');
			shade.addColorStop(0.82, 'rgba(2,6,20,0.12)');
			shade.addColorStop(1, 'rgba(2,6,20,0.55)');
			ctx.fillStyle = shade;
			ctx.beginPath();
			ctx.arc(cx, cy, R, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = 'rgba(140,190,255,0.4)';
			ctx.lineWidth = 1.2;
			ctx.stroke();
		}

		// --- markers for countries too small to click
		this.markerHits = [];
		if (this.style.markers !== 'none' && !this.transition) {
			for (const it of this.items) {
				if (!it.c?.continent) continue;
				if (this.style.markers === 'active' ? !this.isActive(it.id) : !it.c.sovereign) continue;
				const px = it.size * pxPerRad;
				// dots only for genuinely small countries, and only while they're too small to tap
				if (it.f && (px > 9 || (it.c.area ?? 0) > 25000)) continue;
				if (!visibleLL(it.label, 0.05)) continue;
				const pt = p(it.label);
				if (!pt || pt[0] < -20 || pt[1] < -20 || pt[0] > w + 20 || pt[1] > h + 20) continue;
				const isHover = this.hoverId === it.id && this.canPick(it.id);
				const isHl = hl === it;
				const r = isHover || isHl ? 5.5 : 4;
				ctx.beginPath();
				ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2);
				ctx.fillStyle = isHl ? (this.style.highlightColor ?? MAP.accent) : this.colorOf(it, now);
				ctx.fill();
				ctx.strokeStyle = isHover ? MAP.accent : 'rgba(225,235,255,0.75)';
				ctx.lineWidth = isHover ? 1.8 : 1.1;
				ctx.stroke();
				this.markerHits.push({ id: it.id, x: pt[0], y: pt[1] });
			}
		}

		// --- beacon ring around a small highlighted country
		if (hl && visibleLL(hl.label)) {
			const px = hl.size * pxPerRad;
			if (px < 60) {
				const pt = p(hl.label);
				if (pt) {
					const col = rgb(this.style.highlightColor ?? MAP.accent);
					for (let i = 0; i < 2; i++) {
						const t = ((now / 1400 + i / 2) % 1 + 1) % 1;
						ctx.beginPath();
						ctx.arc(pt[0], pt[1], 8 + px / 2 + t * 26, 0, Math.PI * 2);
						ctx.strokeStyle = css(col, (1 - t) * 0.85);
						ctx.lineWidth = 2;
						ctx.stroke();
					}
				}
			}
		}

		// --- steady locator rings for small outlined countries (neighbours, comparison pairs)
		if (this.style.secondary && this.style.secondary.size <= 4) {
			const col = rgb(this.style.secondaryColor ?? MAP.sky);
			for (const id of this.style.secondary) {
				const it = this.byId.get(id);
				if (!it || !visibleLL(it.label)) continue;
				const px = it.size * pxPerRad;
				if (px > 40) continue;
				const pt = p(it.label);
				if (!pt) continue;
				ctx.beginPath();
				ctx.arc(pt[0], pt[1], 9 + px / 2 + 2 * beat, 0, Math.PI * 2);
				ctx.strokeStyle = css(col, 0.9);
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.beginPath();
				ctx.arc(pt[0], pt[1], 3, 0, Math.PI * 2);
				ctx.fillStyle = css(col);
				ctx.fill();
			}
		}

		// --- pulses
		for (const pu of this.pulses) {
			const t = (now - pu.t0) / pu.duration;
			if (t < 0 || t > 1 || !visibleLL(pu.ll)) continue;
			const pt = p(pu.ll);
			if (!pt) continue;
			ctx.beginPath();
			ctx.arc(pt[0], pt[1], 4 + easeOut(t) * pu.size, 0, Math.PI * 2);
			ctx.strokeStyle = css(pu.color, (1 - t) * 0.95);
			ctx.lineWidth = 2.5 * (1 - t) + 0.6;
			ctx.stroke();
		}

		// --- labels
		this.drawLabels(p, center, globe, pxPerRad);

		ctx.restore();
	}

	drawStars(mode) {
		const { ctx, w, h } = this;
		const S = STAR_TILE;
		const ox = ((((-this.lon * 1.6) % S) + S) % S) - S;
		const oy = ((((this.lat * 1.6) % S) + S) % S) - S;
		ctx.globalAlpha = mode === 'globe' ? 1 : 0.5;
		for (let x = ox; x < w; x += S) for (let y = oy; y < h; y += S) ctx.drawImage(this.stars, x, y, S, S);
		ctx.globalAlpha = 1;
	}

	drawLabels(p, center, globe, pxPerRad) {
		const labels = this.style.labels;
		if (!labels) return;
		const { ctx, w, h } = this;
		const all = labels === 'all';
		/** @type {number[][]} */
		const placed = [];
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.lineJoin = 'round';
		const hl = this.style.highlight;
		for (const it of this.items) {
			if (!it.c) continue;
			const text = all ? it.c.name : labels.get(it.id);
			if (!text) continue;
			let alpha = 1;
			if (globe) {
				const d = geoDistance(center, it.label);
				if (d > 1.38) continue;
				if (d > 1.12) alpha = (1.38 - d) / 0.26;
			}
			const px = it.size * pxPerRad;
			if (all && px < 16 && it.id !== hl) continue;
			const pt = p(it.label);
			if (!pt) continue;
			const small = !it.f || px <= 9;
			const x = pt[0];
			const y = small ? pt[1] - 13 : pt[1];
			if (x < -60 || x > w + 60 || y < -20 || y > h + 20) continue;
			const fs = clamp(9.5 + Math.sqrt(px) * 0.42, 10.5, 15.5);
			ctx.font = `600 ${fs.toFixed(1)}px ${FONT}`;
			const tw = ctx.measureText(text).width;
			const box = [x - tw / 2 - 3, y - fs / 2 - 2, x + tw / 2 + 3, y + fs / 2 + 2];
			if (placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
			placed.push(box);
			ctx.globalAlpha = this.frameAlpha * alpha * (all ? 0.92 : 1);
			ctx.lineWidth = 3.4;
			ctx.strokeStyle = MAP.labelHalo;
			ctx.strokeText(text, x, y);
			ctx.fillStyle = MAP.label;
			ctx.fillText(text, x, y);
		}
		ctx.globalAlpha = this.frameAlpha;
	}
}
