import { feature, mesh } from 'topojson-client';

/**
 * @typedef {object} Country
 * @property {string} id        ISO 3166 alpha-3
 * @property {string} a2        ISO alpha-2, lower case (flag file name)
 * @property {string} name
 * @property {string} official
 * @property {string[]} answers         normalized accepted names
 * @property {string[]} capital
 * @property {string[]} capitalAnswers  normalized accepted capitals
 * @property {string|null} continent    quiz region
 * @property {string} region
 * @property {string|null} subregion
 * @property {number|null} pop
 * @property {number|null} area         km²
 * @property {[number, number]} ll      [lon, lat]
 * @property {[number, number]} label   [lon, lat] label / marker point
 * @property {[[number, number], [number, number]]|null} bbox
 * @property {string[]} borders
 * @property {string[]} langs
 * @property {{code: string, name: string, symbol: string}[]} curr
 * @property {string|null} idd
 * @property {string|null} tld
 * @property {boolean} landlocked
 * @property {string|null} demonym
 * @property {boolean} sovereign
 * @property {boolean} shape
 * @property {boolean} flag
 * @property {string[]} [flagTwins]
 * @property {boolean} [flagShared]
 */

/**
 * @typedef {object} World
 * @property {Country[]} countries
 * @property {Map<string, Country>} byId
 * @property {any[]} features
 * @property {Map<string, any>} featureById
 * @property {any} borders  interior borders (MultiLineString)
 * @property {any} coast    coastlines (MultiLineString)
 */

/** @type {Promise<World> | null} */
let pending = null;

/** Loads the bundled map + country data once. */
export function loadWorld() {
	pending ??= Promise.all([import('./world.json'), import('./countries.json')]).then(
		([w, c]) => {
			const topo = w.default;
			/** @type {Country[]} */
			const countries = c.default;
			const object = topo.objects.countries;
			const features = feature(topo, object).features;
			return {
				countries,
				byId: new Map(countries.map((x) => [x.id, x])),
				features,
				featureById: new Map(features.map((f) => [f.id, f])),
				borders: mesh(topo, object, (a, b) => a !== b),
				coast: mesh(topo, object, (a, b) => a === b)
			};
		}
	);
	return pending;
}
