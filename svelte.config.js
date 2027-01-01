// Tauri doesn't have a Node.js server to do proper SSR
// so we use adapter-static with a fallback to index.html to put the site in SPA mode
// See: https://svelte.dev/docs/kit/single-page-apps
// See: https://v2.tauri.app/start/frontend/sveltekit/ for more info
import process from "node:process";
import adapter from "@sveltejs/adapter-static";

// Set when the app is served as a web page under a path, such as /tools/ombak. Empty for Android.
const base = /** @type {'' | `/${string}`} */ (process.env.OMBAK_BASE ?? "");

/** @type {import('@sveltejs/kit').Config} */
const config = {
  kit: {
    adapter: adapter({
      fallback: "index.html",
    }),
    paths: { base },
    // The offline copy is for the web version. The Android app already has its files on the phone.
    serviceWorker: { register: base !== "" },
  },
};

export default config;
