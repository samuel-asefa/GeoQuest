import { browser } from '$app/environment';

/**
 * Deep-reactive state that is saved to localStorage whenever it changes.
 * @template {Record<string, any>} T
 * @param {string} key
 * @param {() => T} defaults
 * @returns {T}
 */
export function persisted(key, defaults) {
	let initial = defaults();
	if (browser) {
		try {
			const raw = localStorage.getItem(key);
			if (raw) initial = { ...initial, ...JSON.parse(raw) };
		} catch {
			// unreadable or blocked storage: start fresh
		}
	}
	const state = $state(initial);
	if (browser) {
		$effect.root(() => {
			$effect(() => {
				const json = JSON.stringify(state);
				try {
					localStorage.setItem(key, json);
				} catch {
					// storage full or unavailable: keep playing without saving
				}
			});
		});
	}
	return state;
}
