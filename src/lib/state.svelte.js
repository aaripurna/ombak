import { fetchTides, analyze, dateKey } from './tides.js';

const DEFAULT_SPOTS = [{ id: 'tanah-lot', name: 'Tanah Lot', lat: -8.63, lon: 115.08 }];
const DEFAULTS = { spots: DEFAULT_SPOTS, spotId: 'tanah-lot', offset: 0, daylightOnly: false, h24: false, days: 7 };

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

const keyOf = (place) => `${place.lat},${place.lon}`;

/** Saved tides by spot. Older versions saved one spot, without a key. */
function loadSaved() {
  const saved = load('ombak.cache', {});
  return saved.series ? { [keyOf(saved)]: saved } : saved;
}

/** Tides are predictable a week out: one fetch per day (in the spot's timezone) is plenty. */
function fetchedToday(raw) {
  if (!raw) return false;
  const off = raw.utcOffset * 1000;
  return dateKey(raw.fetchedAt + off) === dateKey(Date.now() + off);
}

class AppState {
  settings = $state({ ...DEFAULTS, ...load('ombak.settings', {}) });
  saved = $state.raw(loadSaved());
  loading = $state(false);
  error = $state('');
  clock = $state(Date.now());
  tab = $state('today');
  /** @type {string | null} */
  selectedDate = $state(null);
  weekMode = $state('lows');

  spot = $derived(this.settings.spots.find((s) => s.id === this.settings.spotId) ?? this.settings.spots[0]);
  raw = $derived((this.spot && this.saved[keyOf(this.spot)]) ?? null);
  data = $derived.by(() => {
    const data = this.raw ? analyze(this.raw, this.settings, this.clock) : null;
    return data?.days.length ? data : null; // saved tides run out after a week without internet
  });

  save() {
    localStorage.setItem('ombak.settings', JSON.stringify(this.settings));
  }

  update(patch) {
    Object.assign(this.settings, patch);
    this.save();
  }

  /** Keep the tides of a spot, and drop those of spots that are gone. */
  store(raw) {
    const all = { ...this.saved, [keyOf(raw)]: raw };
    const keys = new Set(this.settings.spots.map(keyOf));
    this.saved = Object.fromEntries(Object.entries(all).filter(([key]) => keys.has(key)));
    localStorage.setItem('ombak.cache', JSON.stringify(this.saved));
  }

  async refresh(force = false) {
    if (!this.spot || this.loading) return;
    if (force || !fetchedToday(this.raw)) {
      const key = keyOf(this.spot);
      const isCurrent = () => keyOf(this.spot) === key;
      let failed = false;
      this.loading = true;
      this.error = '';
      try {
        this.store(await fetchTides(this.spot));
      } catch (e) {
        failed = true;
        if (isCurrent()) this.error = this.explain(e);
      } finally {
        this.loading = false;
      }
      if (!isCurrent()) return this.refresh(); // switched to another spot meanwhile
      if (failed) return;
    }
    await this.saveOthers();
  }

  explain(e) {
    if (e instanceof TypeError) {
      // fetch() could not connect
      return this.data ? 'No connection. Showing the saved tides.' : 'No connection, and no saved tides for this spot.';
    }
    return e?.name === 'TimeoutError' ? 'The tide server took too long to answer.' : (e?.message ?? String(e));
  }

  savingOthers = false;

  /** Fetch the other spots too, one by one, so they all open without internet. */
  async saveOthers() {
    if (this.savingOthers) return;
    this.savingOthers = true;
    try {
      for (const spot of [...this.settings.spots]) {
        if (fetchedToday(this.saved[keyOf(spot)])) continue;
        try {
          this.store(await fetchTides(spot));
        } catch (e) {
          if (e instanceof TypeError) return; // no connection: try again next time
        }
      }
    } finally {
      this.savingOthers = false;
    }
  }

  selectSpot(id) {
    this.update({ spotId: id });
    this.selectedDate = null;
    this.error = '';
    this.refresh();
  }

  addSpot({ name, lat, lon }) {
    const id = `${Date.now().toString(36)}`;
    this.settings.spots.push({ id, name, lat, lon });
    this.selectSpot(id);
  }

  removeSpot(id) {
    this.settings.spots = this.settings.spots.filter((s) => s.id !== id);
    if (!this.settings.spots.length) this.settings.spots = [...DEFAULT_SPOTS];
    if (this.settings.spotId === id) this.selectSpot(this.settings.spots[0].id);
    else this.save();
  }

  openDay(t) {
    this.selectedDate = dateKey(t);
    this.tab = 'week';
  }

  start() {
    this.refresh();
    const tick = setInterval(() => (this.clock = Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      this.clock = Date.now();
      this.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }
}

export const app = new AppState();
