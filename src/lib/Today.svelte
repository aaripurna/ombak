<script>
  import { app } from './state.svelte.js';
  import { timeParts, timeStr, rangeStr, hourLabel, dateLong, dayShort, fmtH } from './format.js';
  import { dateKey } from './tides.js';
  import Spark from './Spark.svelte';
  import Icon from './Icon.svelte';
  import { updater } from './update.svelte.js';

  const HOUR = 3600 * 1000;
  let d = $derived(app.data);
  let h24 = $derived(app.settings.h24);

  let caption = $derived.by(() => {
    const low = d?.nextDayLow;
    if (!low) return 'No daylight low in the forecast';
    if (dateKey(low.t) === dateKey(d.now)) return `Best ${rangeStr(low.t - HOUR, low.t, h24)}, before it turns`;
    return `Next daylight low ${dayShort(low.t)}, ${timeStr(low.t, h24)}`;
  });

  // 0 = today's high, 1 = today's low: lime end of the meter means "low water".
  let meter = $derived(d?.today ? 1 - (d.nowH - d.today.min) / (d.today.max - d.today.min || 1) : 0);

  let bars = $derived.by(() => {
    if (!d?.today) return [];
    const day = d.today;
    const lows = day.events.filter((e) => e.kind === 'low' && e.isDay);
    const nowHour = dateKey(d.now) === day.date ? new Date(d.now).getUTCHours() : -1;
    const list = day.points
      .filter((p) => new Date(p.t).getUTCMinutes() === 0)
      .map((p) => {
        const hr = new Date(p.t).getUTCHours();
        return {
          hr,
          h: p.h,
          k: 0.12 + 0.88 * ((p.h - day.min) / (day.max - day.min || 1)),
          win: lows.some((e) => Math.abs(p.t - e.t) <= HOUR),
          now: hr === nowHour,
          past: hr < nowHour,
        };
      });
    const pool = list.filter((b) => b.win);
    const labelled = (pool.length ? pool : list).reduce((a, b) => (b.h < a.h ? b : a));
    labelled.label = true;
    return list;
  });
</script>

<header class="top">
  <div>
    <h1>Tides</h1>
    <p class="sub">{d ? `${dateLong(d.now)}, ${timeStr(d.now, h24)}` : app.spot?.name}</p>
  </div>
  <button class="round" class:spin={app.loading} onclick={() => app.refresh(true)} aria-label="Refresh">
    <Icon name="refresh" size={22} />
  </button>
</header>

{#if updater.available}
  <section class="card update">
    <div>
      <p class="label">Update available</p>
      <p class="uv">Ombak {updater.latest.version}</p>
      {#if updater.install?.state === 'error'}<p class="small warn">{updater.install.message}</p>{/if}
      {#if updater.install?.state === 'permission'}<p class="small muted">Allow Ombak to install apps, then come back</p>{/if}
    </div>
    <div class="ub">
      {#if !updater.install}<button class="later" onclick={() => updater.dismiss()}>Later</button>{/if}
      <button class="get" disabled={updater.busy} onclick={() => updater.download()}>{updater.action}</button>
    </div>
  </section>
{/if}

{#if app.error}
  <div class="card error">
    <p>{app.error}</p>
    <button class="pill-btn" onclick={() => app.refresh(true)}>Try again</button>
  </div>
{/if}

{#if !d}
  <div class="card hero skeleton">
    <div class="row-between"><span class="spot">{app.spot?.name}</span></div>
    <p class="label">Now</p>
    <p class="muted">{app.loading ? 'Loading tides…' : 'No data yet'}</p>
  </div>
{:else}
  <section class="card hero">
    <div class="row-between">
      <span class="spot">{app.spot.name}</span>
      <span class="muted small">{d.rising ? '↑ Rising' : '↓ Falling'}</span>
    </div>
    <p class="label">Now</p>
    <p class="big">{fmtH(d.nowH)}<span class="unit">m</span></p>
    <p class="caption">{caption}</p>
    <div class="meter">
      <div class="track"></div>
      <div class="knob" style="left: {Math.min(1, Math.max(0, meter)) * 100}%"></div>
    </div>
    <div class="row-between tiny"><span>High</span><span>Low</span></div>
  </section>

  <section class="card">
    <p class="label">Tide today</p>
    <div class="bars">
      {#each bars as b (b.hr)}
        <div class="col">
          <div class="bar" class:win={b.win} class:now={b.now && !b.win} class:past={b.past && !b.win}
            style="height: {b.k * 100}%">
            {#if b.label}<span class="val">{fmtH(b.h, 1)} m</span>{/if}
          </div>
          <i class:dot={b.now}></i>
        </div>
      {/each}
    </div>
    <div class="axis">
      {#each [0, 6, 12, 18] as hr}
        <span style="left: {((hr + 0.5) / 24) * 100}%">{hourLabel(hr, h24)}</span>
      {/each}
    </div>
  </section>

  <div class="pair">
    {#each [{ title: 'Next low', e: d.nextLow, color: '#fff' }, { title: 'Next high', e: d.nextHigh, color: 'var(--warn)' }] as { title, e, color }}
      <section class="card small-card">
        <p class="label">{title}</p>
        {#if e}
          {@const tp = timeParts(e.t, h24)}
          <p class="mid">{tp.hm}<span class="unit">{tp.ap}</span></p>
          <Spark points={d.series} from={e.t - 6 * HOUR} to={e.t + 6 * HOUR} mark={e} {color}
            note={`${fmtH(e.h)} m${e.isDay ? '' : ' · dark'}`} />
        {:else}
          <p class="muted">None ahead</p>
        {/if}
      </section>
    {/each}
  </div>

  <section class="card list">
    {#if d.weekBest}
      <button class="row" onclick={() => app.openDay(d.weekBest.t)}>
        <span>Lowest daylight low</span>
        <span class="accent">{dayShort(d.weekBest.t)}, {timeStr(d.weekBest.t, h24)}</span>
        <Icon name="chevron" size={18} />
      </button>
    {/if}
    {#if d.today?.rise}
      <div class="row"><span>Sunrise</span><span class="muted">{timeStr(d.today.rise, h24)}</span></div>
      <div class="row"><span>Sunset</span><span class="muted">{timeStr(d.today.set, h24)}</span></div>
    {/if}
    <button class="row" onclick={() => (app.tab = 'spot')}>
      <span>Spot</span><span class="muted">{app.spot.name}</span><Icon name="chevron" size={18} />
    </button>
  </section>

  <p class="foot">
    Updated {new Date(app.raw.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !h24 })}
    · Open-Meteo model data. Fine for planning a beach trip, not for navigation.
  </p>
{/if}

<style>
  .hero { padding: 22px 24px 18px; }
  .spot { font-size: 22px; font-weight: 600; }
  .big { font-size: 84px; font-weight: 700; letter-spacing: -0.05em; line-height: 1; margin: 6px 0 0; }
  .big .unit { font-size: 30px; letter-spacing: 0; margin-left: 8px; font-weight: 500; }
  .caption { color: var(--muted); font-size: 16px; margin: 16px 0 18px; }
  .meter { position: relative; height: 18px; }
  .track {
    position: absolute; inset: 7px 0; border-radius: 4px;
    background: linear-gradient(90deg, #2d3016, #6d7f1c 55%, var(--accent));
  }
  .knob {
    position: absolute; top: 0; width: 3px; height: 18px; border-radius: 2px;
    background: #fff; transform: translateX(-50%); box-shadow: 0 0 0 2px var(--card);
  }
  .tiny { font-size: 13px; color: var(--muted); margin-top: 8px; }
  .skeleton { min-height: 220px; }

  .bars { display: flex; align-items: flex-end; gap: 3px; height: 120px; margin-top: 30px; }
  .col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; position: relative; }
  .bar { position: relative; width: 100%; border-radius: 4px; background: #3a3a3c; }
  .bar.past { background: #2a2a2c; }
  .bar.now { background: #a1a1a6; }
  .bar.win { background: var(--accent); }
  .col i { width: 4px; height: 4px; margin-top: 5px; border-radius: 50%; }
  .col i.dot { background: #fff; }
  .val {
    position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%);
    white-space: nowrap; font-size: 13px; font-weight: 600;
  }
  .axis { position: relative; height: 18px; margin-top: 8px; font-size: 12px; color: var(--muted); }
  .axis span { position: absolute; transform: translateX(-50%); white-space: nowrap; }

  /* minmax(0, …): a wide time like "10:00 PM" must not stretch its column past the screen. */
  .pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; margin-bottom: 14px; }
  .small-card { padding: 18px 18px 16px; margin: 0; container-type: inline-size; }
  /* Scales with the card so "10:00 PM" fits on one line on narrow phones. */
  .mid { font-size: min(44px, 25cqi); font-weight: 700; letter-spacing: -0.04em; margin: 8px 0 0; line-height: 1; white-space: nowrap; }
  .mid .unit { font-size: min(18px, 10.5cqi); margin-left: 4px; letter-spacing: 0; font-weight: 500; color: var(--muted); }

  .error { color: var(--warn); }
  .update { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 16px 16px 22px; }
  .uv { font-size: 18px; font-weight: 600; margin-top: 4px; }
  .ub { display: flex; gap: 6px; }
  .ub button { height: 40px; padding: 0 16px; border-radius: 999px; font-weight: 600; font-size: 15px; }
  .later { color: var(--muted); }
  .get { background: var(--accent); color: #000; min-width: 96px; font-variant-numeric: tabular-nums; }
  .error p { margin: 0 0 12px; }
</style>
