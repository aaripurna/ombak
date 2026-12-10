// Checks GitHub Releases for a newer APK. Android can't replace an app silently outside the
// Play Store: the app downloads the APK itself (ApkUpdater.kt, exposed as window.OmbakAndroid)
// and opens the system installer, where the user confirms.
import { getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';

// "owner/repo", set at build time (CI passes github.repository). Unset = no update checks.
const REPO = import.meta.env.VITE_UPDATE_REPO;
// GitHub allows 60 unauthenticated requests an hour per IP; one an hour is well inside that.
const CHECK_EVERY_MS = 60 * 60 * 1000;
const KEY = 'ombak.update';

const parse = (v) => String(v).replace(/^v/, '').split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
export function isNewer(a, b) {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

class Updater {
  repo = REPO;
  current = $state('');
  latest = $state(null); // { version, url, notesUrl }
  dismissed = $state(localStorage.getItem(`${KEY}.dismissed`) ?? '');

  status = $state('idle'); // idle | checking | latest | error (shown by the manual check in About)
  /** The install in progress: null, or { state: downloading | permission | installing | error, progress?, message? } */
  install = $state(null);

  newer = $derived(!!this.latest && !!this.current && isNewer(this.latest.version, this.current));
  /** The banner: a newer version the user hasn't waved off with "Later". */
  available = $derived(this.newer && this.latest.version !== this.dismissed);

  /** Check at launch and whenever the app comes back to the foreground: Android keeps the app
   *  alive in the background, so "opening" it is usually a resume, not a fresh start. */
  start() {
    const onNative = (e) => (this.install = e.detail);
    window.addEventListener('ombak-update', onNative);
    this.check();
    const onShow = () => document.visibilityState === 'visible' && this.check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('ombak-update', onNative);
    };
  }

  async check(force = false) {
    try {
      this.current = await getVersion();
    } catch {
      return; // not running inside Tauri (plain browser)
    }
    if (!REPO || !/Android/i.test(navigator.userAgent)) return;

    const cached = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (this.status === 'checking') return;
    if (!force && cached && Date.now() - cached.at < CHECK_EVERY_MS) {
      this.latest = cached.latest;
      return;
    }
    this.status = 'checking';
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`GitHub ${res.status}`);
      const rel = await res.json();
      const apk = rel.assets?.find((a) => a.name.endsWith('.apk'));
      this.latest = apk ? { version: rel.tag_name.replace(/^v/, ''), url: apk.browser_download_url, notesUrl: rel.html_url } : null;
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), latest: this.latest }));
      this.status = this.newer ? 'idle' : 'latest';
    } catch {
      this.status = 'error'; // offline or rate-limited: the next resume tries again
    }
  }

  download() {
    if (!this.latest) return;
    const native = /** @type {any} */ (window).OmbakAndroid;
    if (native) {
      this.install = { state: 'downloading', progress: 0 };
      native.install(this.latest.url);
    } else {
      openUrl(this.latest.url); // older shells without the bridge: let the browser download it
    }
  }

  /** Button text for the install in progress. */
  get action() {
    const i = this.install;
    if (!i) return 'Update';
    if (i.state === 'installing') return 'Install';
    if (i.state === 'downloading') return i.progress != null ? `${Math.round(i.progress * 100)}%` : 'Downloading…';
    if (i.state === 'permission') return 'Allow installs…';
    return 'Retry';
  }
  get busy() {
    return this.install?.state === 'downloading';
  }

  dismiss() {
    this.dismissed = this.latest?.version ?? '';
    localStorage.setItem(`${KEY}.dismissed`, this.dismissed);
  }
}

export const updater = new Updater();
