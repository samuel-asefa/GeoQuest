/** UI-level state shared across screens. */

/** @type {import('../data/world.js').World | null} */
let world = $state.raw(null);

export const data = {
	get world() {
		return world;
	},
	set world(v) {
		world = v;
	}
};

/** @type {import('../geo/GlobeView.js').GlobeStyle} */
let mapStyle = $state.raw({});
/** @type {{ top?: number, right?: number, bottom?: number, left?: number }} */
let mapInsets = $state.raw({});

/** What the globe should show. The active screen writes here. */
export const view = {
	get style() {
		return mapStyle;
	},
	set style(v) {
		mapStyle = v;
	},
	get insets() {
		return mapInsets;
	},
	set insets(v) {
		mapInsets = v;
	},
	/** @type {((id: string | null, pt: { x: number, y: number }) => void) | null} */
	onpick: null,
	/** @type {((id: string | null, pt: { x: number, y: number }) => void) | null} */
	onhover: null
};

export const app = $state({
	vw: 1280,
	vh: 800,
	/** @type {'home' | 'play' | 'explore' | 'hl'} */
	screen: 'home',
	/** @type {null | 'settings' | 'profile' | 'help'} */
	panel: null,
	/** mode id whose setup is open on the home screen */
	/** @type {string | null} */
	setup: null,
	/** @type {null | { m: string, r: string, ru: string, n: number, d: number, s: string, t: boolean, sc: number, by: string }} */
	challenge: null,
	/** country to open when entering the atlas */
	/** @type {string | null} */
	exploreId: null,
	/** @type {'pop' | 'area'} */
	hlMetric: 'pop',
	confetti: 0,
	/** @type {{ id: number, title: string, body?: string, icon?: any, tone?: 'gold' | 'good' | 'info' }[]} */
	toasts: [],
	/** @type {{ id: string, x: number, y: number, extra?: string } | null} */
	tooltip: null,
	/** live region text for screen readers */
	announce: ''
});

let toastId = 0;

/** @param {{ title: string, body?: string, icon?: any, tone?: 'gold' | 'good' | 'info' }} t */
export function toast(t, ms = 4200) {
	const id = ++toastId;
	app.toasts.push({ id, ...t });
	setTimeout(() => {
		const i = app.toasts.findIndex((x) => x.id === id);
		if (i >= 0) app.toasts.splice(i, 1);
	}, ms);
}

export function celebrate() {
	app.confetti += 1;
}

/** @param {string} text */
export function say(text) {
	app.announce = '';
	queueMicrotask(() => (app.announce = text));
}
