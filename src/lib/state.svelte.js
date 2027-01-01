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

class AppState {
  settings = $state({ ...DEFAULTS, ...load('ombak.settings', {}) });
  raw = $state(load('ombak.cache', null));
  loading = $state(false);
  error = $state('');
  clock = $state(Date.now());
  tab = $state('today');
  /** @type {string | null} */
  selectedDate = $state(null);
  weekMode = $state('lows');

  spot = $derived(this.settings.spots.find((s) => s.id === this.settings.spotId) ?? this.settings.spots[0]);
  rawMatches = $derived(!!this.raw && this.raw.lat === this.spot?.lat && this.raw.lon === this.spot?.lon);
  data = $derived.by(() => {
    const data = this.rawMatches ? analyze(this.raw, this.settings, this.clock) : null;
    return data?.days.length ? data : null; // saved tides run out after a week without internet
  });

  save() {
    localStorage.setItem('ombak.settings', JSON.stringify(this.settings));
  }

  update(patch) {
    Object.assign(this.settings, patch);
    this.save();
  }

  /** Tides are predictable a week out: one fetch per day (in the spot's timezone) is plenty. */
  fetchedToday() {
    const off = this.raw.utcOffset * 1000;
    return dateKey(this.raw.fetchedAt + off) === dateKey(Date.now() + off);
  }

  async refresh(force = false) {
    if (!this.spot || this.loading) return;
    if (!force && this.rawMatches && this.fetchedToday()) return;
    this.loading = true;
    this.error = '';
    try {
      const raw = await fetchTides(this.spot);
      // Ignore a late answer for a spot the user has since switched away from.
      if (raw.lat === this.spot.lat && raw.lon === this.spot.lon) {
        this.raw = raw;
        localStorage.setItem('ombak.cache', JSON.stringify(raw));
      }
    } catch (e) {
      if (e instanceof TypeError) {
        // fetch() could not connect
        this.error = this.data ? 'No connection. Showing the saved tides.' : 'No connection, and no saved tides for this spot.';
      } else {
        this.error = e?.name === 'TimeoutError' ? 'The tide server took too long to answer.' : (e?.message ?? String(e));
      }
    } finally {
      this.loading = false;
    }
  }

  selectSpot(id) {
    this.update({ spotId: id });
    this.selectedDate = null;
    this.refresh(true);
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
