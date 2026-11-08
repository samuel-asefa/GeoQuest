/**
 * Handle to the live globe so any component can steer the camera.
 * Globe.svelte sets `globe.view` on mount.
 */
export const globe = {
	/** @type {import('./GlobeView.js').GlobeView | null} */
	view: null,

	/** @param {string} id @param {{fill?: number, maxK?: number, minK?: number}} [opts] */
	flyToCountry(id, opts) {
		return this.view?.flyToCountry(id, opts) ?? Promise.resolve();
	},
	/** @param {string[]} ids @param {{fill?: number, maxK?: number, minK?: number}} [opts] */
	fit(ids, opts) {
		return this.view?.fitIds(ids, opts) ?? Promise.resolve();
	},
	home(opts) {
		return this.view?.home(opts) ?? Promise.resolve();
	},
	/** @param {string|[number, number]} target @param {string} color @param {{size?: number, duration?: number}} [opts] */
	pulse(target, color, opts) {
		this.view?.pulse(target, color, opts);
	},
	/** @param {string} id @param {string} color @param {number} [ms] */
	flash(id, color, ms) {
		this.view?.flash(id, color, ms);
	},
	zoomIn() {
		this.view?.zoomBy(1.6);
	},
	zoomOut() {
		this.view?.zoomBy(1 / 1.6);
	},
	/** @param {number} dx @param {number} dy */
	pan(dx, dy) {
		this.view?.flyTo(
			{
				lon: this.view.lon + dx / Math.max(1, this.view.k),
				lat: this.view.lat + dy / Math.max(1, this.view.k),
				k: this.view.k
			},
			{ duration: 260 }
		);
	}
};
