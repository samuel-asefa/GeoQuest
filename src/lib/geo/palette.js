/** Map colours. Keep in sync with the CSS tokens in app.css. */
export const MAP = {
	land: '#33476a',
	landDim: '#172236',
	hover: '#46618c',
	border: 'rgba(4, 8, 18, 0.92)',
	coast: 'rgba(160, 205, 255, 0.32)',
	graticule: 'rgba(130, 175, 255, 0.075)',
	accent: '#f6c454',
	sky: '#7cc4ff',
	label: '#e9eefb',
	labelHalo: 'rgba(3, 7, 16, 0.88)'
};

/** Answer colours: 1st, 2nd, 3rd try, and missed (0). */
export const RESULTS = {
	standard: { 1: '#34d399', 2: '#facc15', 3: '#fb923c', 0: '#f43f5e' },
	colorblind: { 1: '#4f9dff', 2: '#b3d4ff', 3: '#ffb000', 0: '#dc267f' }
};

/** Mastery colours from unknown to mastered. */
export const MASTERY = {
	standard: ['#f43f5e', '#fb923c', '#facc15', '#34d399'],
	colorblind: ['#dc267f', '#ffb000', '#b3d4ff', '#4f9dff']
};

export function resultColors(colorblind = false) {
	return colorblind ? RESULTS.colorblind : RESULTS.standard;
}

export function masteryColors(colorblind = false) {
	return colorblind ? MASTERY.colorblind : MASTERY.standard;
}
