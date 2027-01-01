/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />
// Lets the web version open without internet. The tides themselves are saved by state.svelte.js.
import { base, build, files, version } from '$service-worker';

const sw = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
const PREFIX = 'ombak-';
const CACHE = PREFIX + version;
const PAGE = `${base}/`;
// A weak signal at the beach should not hold up an app that is already on the phone.
const WAIT_MS = 3000;

// The page and its files are saved together, so they always fit each other. A new version
// takes over once every window of the old one is closed.
sw.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([PAGE, ...build, ...files])));
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)))
    )
  );
});

/** The live page when it answers in time, so logins and updates keep working. Otherwise the saved one. */
async function openPage(request) {
  const live = fetch(request).then((res) => {
    if (res.status >= 500) throw new Error(`Server error ${res.status}`);
    return res;
  });
  const late = new Promise((_, reject) => setTimeout(() => reject(new Error('Too slow')), WAIT_MS));
  try {
    return await Promise.race([live, late]);
  } catch {
    live.catch(() => {}); // it may still fail later, with nobody waiting for it
    return (await savedCopy(PAGE)) ?? live;
  }
}

const savedCopy = async (key) => (await caches.open(CACHE)).match(key);

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    if (url.pathname === PAGE) event.respondWith(openPage(request));
  } else if (build.includes(url.pathname) || files.includes(url.pathname)) {
    event.respondWith(savedCopy(url.pathname).then((res) => res ?? fetch(request)));
  }
});
