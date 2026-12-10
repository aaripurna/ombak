// Port of tide_lows.rb: Open-Meteo Marine (15-min sea level) + forecast (sunrise/sunset).
// All times are "wall-clock" milliseconds at the spot: Date.UTC(local fields).
// Read them back with getUTC* so the phone's own timezone never interferes.

const STEP = 15 * 60 * 1000;

export function parseLocal(s) {
  const [y, mo, d, h = 0, mi = 0] = s.match(/\d+/g).map(Number);
  return Date.UTC(y, mo - 1, d, h, mi);
}

export const dateKey = (t) => new Date(t).toISOString().slice(0, 10);

async function getJson(url, params) {
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Request failed (${res.status}) ${body.slice(0, 160)}`);
  }
  return res.json();
}

/** Fetch raw data for a spot (always 7 days; display filters later). */
export async function fetchTides(spot) {
  const common = { latitude: spot.lat, longitude: spot.lon, timezone: 'auto', forecast_days: 7 };
  const [marine, sun] = await Promise.all([
    getJson('https://marine-api.open-meteo.com/v1/marine', { ...common, minutely_15: 'sea_level_height_msl' }),
    getJson('https://api.open-meteo.com/v1/forecast', { ...common, daily: 'sunrise,sunset' }),
  ]);

  const m = marine.minutely_15 ?? {};
  const series = (m.time ?? [])
    .map((t, i) => ({ t: parseLocal(t), h: m.sea_level_height_msl?.[i] }))
    .filter((p) => p.h != null);
  if (series.length < 3) {
    throw new Error('No tide data here. The point may be treated as land: move it a little further offshore.');
  }

  const dly = sun.daily ?? {};
  const days = (dly.time ?? []).map((date, i) => ({
    date,
    rise: parseLocal(dly.sunrise[i]),
    set: parseLocal(dly.sunset[i]),
  }));

  return {
    spotId: spot.id,
    lat: spot.lat,
    lon: spot.lon,
    fetchedAt: Date.now(),
    utcOffset: marine.utc_offset_seconds ?? 0,
    tz: marine.timezone,
    series,
    sun: days,
  };
}

/** Local minima/maxima, refined with a parabola through the 3 surrounding points. */
export function extrema(series) {
  const out = [];
  for (let i = 1; i < series.length - 1; i++) {
    const a = series[i - 1].h, b = series[i].h, c = series[i + 1].h;
    const kind = b < a && b <= c ? 'low' : b > a && b >= c ? 'high' : null;
    if (!kind) continue;
    const denom = a - 2 * b + c;
    const shift = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
    out.push({ kind, t: Math.round(series[i].t + shift * STEP), h: b - 0.25 * (a - c) * shift });
  }
  return out;
}

export function heightAt(series, t) {
  if (!series.length) return null;
  if (t <= series[0].t) return series[0].h;
  for (let i = 1; i < series.length; i++) {
    const p = series[i - 1], q = series[i];
    if (t <= q.t) return p.h + ((q.h - p.h) * (t - p.t)) / (q.t - p.t);
  }
  return series.at(-1).h;
}

const lowest = (list) => list.reduce((best, e) => (!best || e.h < best.h ? e : best), null);
const highest = (list) => list.reduce((best, e) => (!best || e.h > best.h ? e : best), null);

/** Turn raw data into everything the screens need. */
export function analyze(raw, settings, nowMs) {
  const now = nowMs + raw.utcOffset * 1000;
  const series = raw.series.map((p) => ({ t: p.t, h: p.h + settings.offset }));
  const sun = new Map(raw.sun.map((d) => [d.date, d]));

  const events = extrema(series).map((e) => {
    const date = dateKey(e.t);
    const s = sun.get(date);
    return { ...e, date, isDay: !!s && e.t >= s.rise && e.t <= s.set };
  });

  const byDate = new Map();
  for (const p of series) {
    const k = dateKey(p.t);
    if (!byDate.has(k)) byDate.set(k, []);
    byDate.get(k).push(p);
  }

  // Skip days already over (a cached response can be a few days old when offline).
  const days = [...byDate.entries()].filter(([date]) => date >= dateKey(now)).slice(0, settings.days).map(([date, points]) => {
    const evs = events.filter((e) => e.date === date);
    const lows = evs.filter((e) => e.kind === 'low');
    const highs = evs.filter((e) => e.kind === 'high');
    const s = sun.get(date);
    return {
      date,
      t: points[0].t,
      points,
      events: evs,
      rise: s?.rise ?? null,
      set: s?.set ?? null,
      min: Math.min(...points.map((p) => p.h)),
      max: Math.max(...points.map((p) => p.h)),
      bestLow: lowest(lows.filter((e) => e.isDay)),
      lowestLow: lowest(lows),
      highestHigh: highest(settings.daylightOnly ? highs.filter((e) => e.isDay) : highs),
    };
  });

  const shown = new Set(days.map((d) => d.date));
  const upcoming = events.filter((e) => e.t > now && shown.has(e.date));
  const nowH = heightAt(series, now);
  const later = heightAt(series, now + STEP);

  return {
    now,
    series,
    events,
    days,
    today: days.find((d) => d.date === dateKey(now)) ?? days[0],
    nowH,
    rising: later != null && nowH != null ? later > nowH : null,
    nextLow: upcoming.find((e) => e.kind === 'low' && (!settings.daylightOnly || e.isDay)),
    nextHigh: upcoming.find((e) => e.kind === 'high' && (!settings.daylightOnly || e.isDay)),
    nextDayLow: upcoming.find((e) => e.kind === 'low' && e.isDay),
    weekBest: lowest(days.map((d) => d.bestLow).filter(Boolean)),
  };
}
