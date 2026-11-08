/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { build, files, prerendered, version } from '$service-worker';

/** Offline support: precache the app shell, cache flags as they are viewed. */

const sw = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
const CACHE = `geoquest-${version}`;
const RUNTIME = 'geoquest-flags';

// Skip font subsets we never need for English UI text.
const skipFont = (/** @type {string} */ f) => /(cyrillic|greek|vietnamese)/.test(f);
const PRECACHE = [
	...build.filter((f) => !skipFont(f)),
	...files.filter((f) => !f.includes('/flags/')),
	...prerendered
];

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== RUNTIME).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin) return;

	event.respondWith(
		(async () => {
			const precached = await caches.open(CACHE).then((c) => c.match(url.pathname));
			if (precached && PRECACHE.includes(url.pathname)) return precached;

			if (url.pathname.includes('/flags/')) {
				const flags = await caches.open(RUNTIME);
				const hit = await flags.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				if (res.ok) flags.put(req, res.clone());
				return res;
			}

			try {
				return await fetch(req);
			} catch (err) {
				// offline: fall back to anything cached, then the app shell
				const any = (await caches.match(req)) ?? (await caches.match(prerendered[0] ?? '/'));
				if (any) return any;
				throw err;
			}
		})()
	);
});
