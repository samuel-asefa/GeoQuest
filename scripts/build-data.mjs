/**
 * Builds GeoQuest's bundled geography data.
 *
 *   node scripts/build-data.mjs
 *
 * Inputs
 *   - world-atlas (Natural Earth 1:50m admin-0 boundaries)
 *   - world-countries (names, capitals, borders, languages, currencies…)
 *   - scripts/population.json (population figures, keyed by ISO alpha-3)
 *   - flag-icons (SVG flags, copied into static/flags)
 *
 * Outputs
 *   - src/lib/data/world.json      simplified + quantized TopoJSON, ids are ISO alpha-3
 *   - src/lib/data/countries.json  per-country metadata used by the game
 *   - static/flags/*.svg           one flag per country
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { feature, quantize } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify, sphericalTriangleArea, quantile } from 'topojson-simplify';
import { geoArea, geoBounds, geoContains, geoCentroid } from 'd3-geo';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));

const atlas = require('world-atlas/countries-50m.json');
const meta = require('world-countries');
const population = JSON.parse(readFileSync(join(root, 'scripts/population.json'), 'utf8'));

// Atlas shapes that have no ISO numeric code, mapped to the country they belong to.
const NAME_FALLBACK = {
	Somaliland: 'SOM',
	Kosovo: 'UNK',
	'N. Cyprus': 'CYP',
	'Siachen Glacier': 'IND',
	'Indian Ocean Ter.': 'AUS'
};

// Not UN members, but widely treated as sovereign states.
const EXTRA_SOVEREIGN = new Set(['VAT', 'PSE', 'UNK', 'TWN']);

// Extra accepted spellings for typing modes.
const NAME_ALIASES = {
	USA: ['usa', 'us', 'america', 'united states of america', 'the states'],
	GBR: ['uk', 'britain', 'great britain', 'england', 'united kingdom of great britain and northern ireland'],
	ARE: ['uae', 'emirates'],
	COD: ['drc', 'dr congo', 'democratic republic of congo', 'democratic republic of the congo', 'congo kinshasa', 'zaire'],
	COG: ['congo', 'republic of congo', 'congo brazzaville'],
	CAF: ['car'],
	PNG: ['png'],
	CZE: ['czech republic', 'czechia'],
	CIV: ['ivory coast', 'cote divoire'],
	MMR: ['burma'],
	SWZ: ['swaziland', 'eswatini'],
	MKD: ['macedonia', 'north macedonia'],
	TLS: ['east timor', 'timor leste'],
	NLD: ['holland', 'the netherlands'],
	VAT: ['vatican', 'vatican city', 'holy see'],
	KOR: ['south korea', 'korea'],
	PRK: ['north korea'],
	RUS: ['russia', 'russian federation'],
	CPV: ['cape verde', 'cabo verde'],
	TUR: ['turkey', 'turkiye'],
	FSM: ['micronesia'],
	BIH: ['bosnia', 'bosnia and herzegovina', 'bosnia herzegovina'],
	LAO: ['laos'],
	VNM: ['vietnam', 'viet nam'],
	IRN: ['iran', 'persia'],
	SYR: ['syria'],
	BOL: ['bolivia'],
	VEN: ['venezuela'],
	TZA: ['tanzania'],
	MDA: ['moldova'],
	PSE: ['palestine', 'state of palestine'],
	UNK: ['kosovo'],
	TWN: ['taiwan', 'republic of china'],
	BHS: ['bahamas', 'the bahamas'],
	GMB: ['gambia', 'the gambia'],
	KNA: ['st kitts', 'saint kitts', 'st kitts and nevis'],
	VCT: ['st vincent', 'saint vincent', 'st vincent and the grenadines'],
	LCA: ['st lucia'],
	STP: ['sao tome', 'sao tome and principe'],
	DOM: ['dominican republic', 'dr'],
	BRN: ['brunei'],
	SVK: ['slovakia'],
	SVN: ['slovenia'],
	GNQ: ['equatorial guinea'],
	GNB: ['guinea bissau'],
	ESH: ['western sahara'],
	FLK: ['falklands', 'falkland islands', 'malvinas'],
	HKG: ['hong kong'],
	MAC: ['macau', 'macao']
};

const CAPITAL_ALIASES = {
	USA: ['washington', 'washington dc', 'dc'],
	UKR: ['kiev', 'kyiv'],
	KAZ: ['astana', 'nur sultan'],
	IND: ['new delhi', 'delhi'],
	MEX: ['mexico city', 'ciudad de mexico', 'cdmx'],
	CHN: ['beijing', 'peking'],
	MMR: ['naypyidaw', 'nay pyi taw', 'naypyitaw'],
	MNG: ['ulaanbaatar', 'ulan bator'],
	NPL: ['kathmandu', 'katmandu'],
	LKA: ['sri jayawardenepura kotte', 'kotte', 'colombo'],
	TCD: ['ndjamena', 'n djamena'],
	YEM: ['sanaa', 'sana a'],
	VNM: ['hanoi', 'ha noi'],
	CHE: ['bern', 'berne'],
	BDI: ['gitega', 'bujumbura'],
	CIV: ['yamoussoukro'],
	MDV: ['male'],
	BOL: ['sucre', 'la paz'],
	NLD: ['amsterdam'],
	PSE: ['ramallah', 'east jerusalem'],
	MYS: ['kuala lumpur', 'kl'],
	PLW: ['ngerulmud', 'melekeok'],
	FSM: ['palikir'],
	MHL: ['majuro'],
	NRU: ['yaren'],
	TUV: ['funafuti'],
	KIR: ['tarawa', 'south tarawa'],
	BEN: ['porto novo', 'cotonou'],
	CMR: ['yaounde'],
	TGO: ['lome'],
	COL: ['bogota'],
	IRL: ['dublin'],
	FJI: ['suva'],
	SWZ: ['mbabane', 'lobamba'],
	ZAF: ['pretoria', 'cape town', 'bloemfontein'],
	MAR: ['rabat'],
	TWN: ['taipei'],
	KOR: ['seoul'],
	PRK: ['pyongyang'],
	GEO: ['tbilisi'],
	MDA: ['chisinau', 'kishinev'],
	ARM: ['yerevan'],
	TKM: ['ashgabat', 'ashkhabad'],
	KGZ: ['bishkek'],
	TJK: ['dushanbe'],
	UZB: ['tashkent'],
	GNB: ['bissau'],
	CPV: ['praia'],
	EST: ['tallinn'],
	UNK: ['pristina', 'prishtina']
};

function continentOf(c) {
	if (c.region === 'Americas') return c.subregion === 'South America' ? 'South America' : 'North America';
	if (['Africa', 'Asia', 'Europe', 'Oceania'].includes(c.region)) return c.region;
	return null; // Antarctic
}

function normalize(s) {
	return s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/\bst\.?\s/g, 'saint ')
		.replace(/['’`]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.replace(/^the /, '')
		.trim();
}

function uniqNormalized(list) {
	const out = new Set();
	for (const s of list) {
		if (!s) continue;
		const n = normalize(s);
		if (n.length >= 2) out.add(n);
	}
	return [...out];
}

// ---------------------------------------------------------------- geometry

const metaByNum = new Map(meta.map((c) => [c.ccn3, c]));
const metaById = new Map(meta.map((c) => [c.cca3, c]));
const atlasFeatures = feature(atlas, atlas.objects.countries).features;

/** @type {Map<string, number[][][][]>} cca3 -> polygons */
const polygonsById = new Map();
for (const f of atlasFeatures) {
	const id = metaByNum.get(f.id)?.cca3 ?? NAME_FALLBACK[f.properties.name];
	if (!id) {
		console.warn('No country for atlas feature', f.id, f.properties.name);
		continue;
	}
	const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
	polygonsById.set(id, [...(polygonsById.get(id) ?? []), ...polys]);
}

const merged = {
	type: 'FeatureCollection',
	features: [...polygonsById].map(([id, polys]) => ({
		type: 'Feature',
		id,
		properties: {},
		geometry: { type: 'MultiPolygon', coordinates: polys }
	}))
};

let topo = topology({ countries: merged });
topo = presimplify(topo, sphericalTriangleArea);
topo = simplify(topo, quantile(topo, 0.5));
// drop the simplification weights, then quantize + delta-encode for a small file
topo.arcs = topo.arcs.map((arc) => arc.map(([x, y]) => [x, y]));
topo = quantize(topo, 5e4);
for (const g of topo.objects.countries.geometries) delete g.properties;
delete topo.bbox;

// Re-read the simplified shapes so labels/bounds match what is drawn.
const simplified = new Map(feature(topo, topo.objects.countries).features.map((f) => [f.id, f]));

/** Largest polygon (for the label) and the polygons big enough to frame when zooming in. */
function mainPolygons(f) {
	const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
	// geoArea of a mis-wound ring is ~4π; ignore those
	const sized = polys
		.map((p) => ({ p, a: geoArea({ type: 'Polygon', coordinates: p }) }))
		.filter((x) => x.a < 2 * Math.PI)
		.sort((a, b) => b.a - a.a);
	if (!sized.length) return { largest: { type: 'Polygon', coordinates: polys[0] }, frame: f.geometry };
	const big = sized.filter((x) => x.a >= sized[0].a * 0.25).map((x) => x.p);
	return {
		largest: { type: 'Polygon', coordinates: sized[0].p },
		frame: { type: 'MultiPolygon', coordinates: big }
	};
}

/** Rough pole-of-inaccessibility: the interior grid point farthest from the outline. */
function labelPoint(poly) {
	const centroid = geoCentroid(poly);
	const [[w, s], [e, n]] = geoBounds(poly);
	const east = e < w ? e + 360 : e;
	const ring = poly.coordinates[0];
	const steps = 36;
	let best = geoContains(poly, centroid) ? centroid : null;
	let bestD = best ? minDist(best, ring) : -1;
	for (let i = 0; i <= steps; i++) {
		for (let j = 0; j <= steps; j++) {
			let lon = w + ((east - w) * i) / steps;
			if (lon > 180) lon -= 360;
			const lat = s + ((n - s) * j) / steps;
			const pt = [lon, lat];
			if (!geoContains(poly, pt)) continue;
			const d = minDist(pt, ring);
			// prefer points near the centroid when the shape is roughly convex
			if (d > bestD * 1.15) {
				best = pt;
				bestD = d;
			}
		}
	}
	return (best ?? centroid).map((v) => Math.round(v * 100) / 100);
}

function minDist([x, y], ring) {
	let d = Infinity;
	const k = Math.cos((y * Math.PI) / 180);
	for (const [px, py] of ring) {
		let dx = Math.abs(px - x);
		if (dx > 180) dx = 360 - dx;
		const dd = (dx * k) ** 2 + (py - y) ** 2;
		if (dd < d) d = dd;
	}
	return Math.sqrt(d);
}

const round2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- metadata

const countries = [];
for (const c of meta) {
	const continent = continentOf(c);
	const shape = simplified.get(c.cca3);
	const sovereign = !!c.unMember || EXTRA_SOVEREIGN.has(c.cca3);
	// Keep every sovereign state; keep territories only if we can draw them.
	if (!sovereign && !shape) continue;

	let label = [c.latlng[1], c.latlng[0]];
	let bbox = null;
	if (shape) {
		const { largest, frame } = mainPolygons(shape);
		label = labelPoint(largest);
		const b = geoBounds(frame);
		bbox = b.map((p) => p.map(round2));
	}

	const capitals = c.capital ?? [];
	const capitalAnswers = uniqNormalized([
		...capitals,
		...capitals.map((cap) => cap.replace(/\s+city$/i, '')),
		...(CAPITAL_ALIASES[c.cca3] ?? [])
	]);

	const nameAnswers = uniqNormalized([
		c.name.common,
		c.name.official,
		...c.altSpellings.filter((s) => s.length > 3 && /^[\p{Script=Latin}\s.'’()-]+$/u.test(s)),
		...(NAME_ALIASES[c.cca3] ?? [])
	]);

	const pop = population[c.cca3] ?? population[c.cca2] ?? null;
	const idd = c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : null;

	const flagSrc = join(root, 'node_modules/flag-icons/flags/4x3', `${c.cca2.toLowerCase()}.svg`);
	const hasFlag = existsSync(flagSrc);

	countries.push({
		id: c.cca3,
		a2: c.cca2.toLowerCase(),
		name: c.name.common,
		official: c.name.official,
		answers: nameAnswers,
		capital: capitals,
		capitalAnswers,
		continent,
		region: c.region,
		subregion: c.subregion || null,
		pop,
		area: c.area > 0 ? c.area : null,
		ll: [round2(c.latlng[1]), round2(c.latlng[0])],
		label,
		bbox,
		borders: c.borders ?? [],
		langs: Object.values(c.languages ?? {}),
		curr: Object.entries(c.currencies ?? {}).map(([code, v]) => ({ code, name: v.name, symbol: v.symbol ?? '' })),
		idd,
		tld: c.tld?.[0] ?? null,
		landlocked: !!c.landlocked,
		demonym: c.demonyms?.eng?.m ?? null,
		sovereign,
		shape: !!shape,
		flag: hasFlag
	});
}

// Shapes that exist in the atlas but aren't quizzable (e.g. Antarctica) are still drawn.
for (const id of simplified.keys()) {
	if (!countries.some((c) => c.id === id) && !metaById.has(id)) console.warn('Unlisted shape', id);
}

countries.sort((a, b) => a.name.localeCompare(b.name));

// Flags that look the same. Flag modes accept either country and never offer twins as choices.
const LOOKALIKE_FLAGS = [
	['MCO', 'IDN'],
	['TCD', 'ROU'],
	['FRA', 'MAF', 'BLM', 'SPM', 'WLF']
];
const flagHash = new Map();
for (const c of countries) {
	if (!c.flag) continue;
	const svg = readFileSync(join(root, 'node_modules/flag-icons/flags/4x3', `${c.a2}.svg`), 'utf8')
		.replace(/\s+id="flag-icons-[a-z-]+"/, '')
		.replace(/\b(id|clip-path|href|mask|fill)="(url\()?#?[a-z]{2}-/g, '$1="$2#X-')
		.replace(/\s+/g, ' ');
	const h = createHash('md5').update(svg).digest('hex');
	flagHash.set(h, [...(flagHash.get(h) ?? []), c.id]);
}
const twinGroups = [...flagHash.values()].filter((g) => g.length > 1).concat(LOOKALIKE_FLAGS);
for (const group of twinGroups) {
	for (const id of group) {
		const c = countries.find((x) => x.id === id);
		if (c) c.flagTwins = [...new Set([...(c.flagTwins ?? []), ...group.filter((g) => g !== id)])];
	}
}
// A territory that just reuses its sovereign's flag can't be asked in flag modes.
for (const c of countries) {
	if (!c.sovereign && c.flagTwins?.some((id) => countries.find((x) => x.id === id)?.sovereign)) c.flagShared = true;
}
console.log('flag twins:', twinGroups.map((g) => g.join('=')).join(', '));

// ---------------------------------------------------------------- write

const dataDir = join(root, 'src/lib/data');
mkdirSync(dataDir, { recursive: true });
writeFileSync(join(dataDir, 'world.json'), JSON.stringify(topo));
writeFileSync(join(dataDir, 'countries.json'), JSON.stringify(countries));

const flagDir = join(root, 'static/flags');
rmSync(flagDir, { recursive: true, force: true });
mkdirSync(flagDir, { recursive: true });
for (const c of countries) {
	if (!c.flag) continue;
	copyFileSync(join(root, 'node_modules/flag-icons/flags/4x3', `${c.a2}.svg`), join(flagDir, `${c.a2}.svg`));
}

const points = topo.arcs.reduce((s, a) => s + a.length, 0);
console.log(
	`world.json: ${topo.objects.countries.geometries.length} shapes, ${points} points\n` +
		`countries.json: ${countries.length} countries (${countries.filter((c) => c.sovereign).length} sovereign)\n` +
		`flags: ${countries.filter((c) => c.flag).length}`
);
