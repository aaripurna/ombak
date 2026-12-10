// Checks GitHub Releases for a newer APK. Android can't replace an app silently outside the
// Play Store, so this only offers the download; the user confirms the install.
import { getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';

// "owner/repo", set at build time (CI passes github.repository). Unset = no update checks.
const REPO = import.meta.env.VITE_UPDATE_REPO;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const KEY = 'ombak.update';

const parse = (v) => String(v).replace(/^v/, '').split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
export function isNewer(a, b) {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

class Updater {
  current = $state('');
  latest = $state(null); // { version, url, notesUrl }
  dismissed = $state(localStorage.getItem(`${KEY}.dismissed`) ?? '');

  available = $derived(
    !!this.latest && !!this.current && isNewer(this.latest.version, this.current) && this.latest.version !== this.dismissed
  );

  async check(force = false) {
    try {
      this.current = await getVersion();
    } catch {
      return; // not running inside Tauri (plain browser)
    }
    if (!REPO || !/Android/i.test(navigator.userAgent)) return;

    const cached = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!force && cached && Date.now() - cached.at < CHECK_EVERY_MS) {
      this.latest = cached.latest;
      return;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return;
      const rel = await res.json();
      const apk = rel.assets?.find((a) => a.name.endsWith('.apk'));
      this.latest = apk ? { version: rel.tag_name.replace(/^v/, ''), url: apk.browser_download_url, notesUrl: rel.html_url } : null;
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), latest: this.latest }));
    } catch {
      // offline or rate-limited: try again next launch
    }
  }

  download() {
    if (this.latest) openUrl(this.latest.url);
  }

  dismiss() {
    this.dismissed = this.latest?.version ?? '';
    localStorage.setItem(`${KEY}.dismissed`, this.dismissed);
  }
}

export const updater = new Updater();
