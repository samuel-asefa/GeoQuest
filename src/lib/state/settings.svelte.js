import { browser } from '$app/environment';
import { persisted } from './persist.svelte.js';

export const settings = persisted('geoquest:settings', () => ({
	sound: true,
	volume: 0.7,
	haptics: true,
	/** @type {'globe' | 'flat'} */
	view: 'globe',
	colorblind: false,
	/** @type {'system' | 'on' | 'off'} */
	motion: 'system',
	labels: true,
	autoRotate: true,
	name: '',
	/** last options picked per mode */
	/** @type {Record<string, any>} */
	setup: {}
}));

const media = browser ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let systemReduced = $state(media?.matches ?? false);
media?.addEventListener('change', (e) => (systemReduced = e.matches));

export const motion = {
	get reduced() {
		return settings.motion === 'on' || (settings.motion === 'system' && systemReduced);
	}
};
