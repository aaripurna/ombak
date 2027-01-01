<script>
  import { base } from '$app/paths';
  import { app } from './state.svelte.js';
  import { fmtH } from './format.js';
  import Icon from './Icon.svelte';
  import MapPicker from './MapPicker.svelte';
  import { updater } from './update.svelte.js';

  // Set only in the web version served under a path: /tools/ombak goes back to /tools/.
  const back = base && base.slice(0, base.lastIndexOf('/') + 1);

  let name = $state('');
  let lat = $state('');
  let lon = $state('');
  let formError = $state('');

  function add(ev) {
    ev.preventDefault();
    const la = Number(lat), lo = Number(lon);
    if (!name.trim()) return (formError = 'Give the spot a name.');
    if (!Number.isFinite(la) || la < -90 || la > 90) return (formError = 'Latitude must be between −90 and 90.');
    if (!Number.isFinite(lo) || lo < -180 || lo > 180) return (formError = 'Longitude must be between −180 and 180.');
    formError = '';
    app.addSpot({ name: name.trim(), lat: la, lon: lo });
    name = lat = lon = '';
    app.tab = 'today';
  }

  // Open-Meteo snaps each request to its nearest sea grid cell, so ask it where the data for the
  // picked point really comes from and how far away that is.
  let probe = $state(''); // '', 'checking', 'ok', 'far', 'land', 'error'
  let cell = $state(null); // { lat, lon, km }
  const km = (a, b, c, d) => {
    const r = Math.PI / 180;
    const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  $effect(() => {
    const la = parseFloat(lat), lo = parseFloat(lon);
    cell = null;
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return void (probe = '');
    probe = 'checking';
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ latitude: String(la), longitude: String(lo), forecast_days: '1', minutely_15: 'sea_level_height_msl' });
        const res = await fetch(`https://marine-api.open-meteo.com/v1/marine?${q}`);
        const j = await res.json();
        if (stale) return;
        const hs = j.minutely_15?.sea_level_height_msl ?? [];
        if (!res.ok || !hs.some((h) => h != null)) return void (probe = 'land');
        cell = { lat: j.latitude, lon: j.longitude, km: km(la, lo, j.latitude, j.longitude) };
        probe = cell.km > 5 ? 'far' : 'ok';
      } catch {
        if (!stale) probe = 'error';
      }
    }, 600);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  });

  const setOffset = (v) => app.update({ offset: Math.round(v * 10) / 10 });
  const setDays = (v) => app.update({ days: Math.min(7, Math.max(1, v)) });
</script>

<header class="top">
  <div>
    <h1>Spot</h1>
    <p class="sub">Where and how to read the tide</p>
  </div>
  {#if back}<a class="pill-btn back" href={back} data-sveltekit-reload>Back</a>{/if}
</header>

<p class="label section">Saved spots</p>
<section class="card list">
  {#each app.settings.spots as s (s.id)}
    <div class="row spot">
      <button class="pick" onclick={() => app.selectSpot(s.id)}>
        <span class="check" class:on={s.id === app.spot.id}><Icon name="check" size={16} /></span>
        <span class="nm">{s.name}<small>{s.lat.toFixed(3)}, {s.lon.toFixed(3)}</small></span>
      </button>
      {#if app.settings.spots.length > 1}
        <button class="x" onclick={() => app.removeSpot(s.id)} aria-label="Remove {s.name}">
          <Icon name="close" size={16} />
        </button>
      {/if}
    </div>
  {/each}
</section>

<p class="label section">Add a spot</p>
<form class="card form" onsubmit={add}>
  <MapPicker bind:lat bind:lon {cell} center={app.spot} spots={app.settings.spots} />
  <input placeholder="Name" bind:value={name} />
  <div class="two">
    <input placeholder="Latitude" inputmode="decimal" bind:value={lat} />
    <input placeholder="Longitude" inputmode="decimal" bind:value={lon} />
  </div>
  {#if probe === 'ok'}
    <p class="hint ok">✓ Tide data from {cell.km < 1 ? 'right here' : `${cell.km.toFixed(1)} km away`}</p>
  {:else if probe === 'far'}
    <p class="hint warn">Nearest tide data is {cell.km.toFixed(0)} km away (ring on the map). Pick a point closer to the sea.</p>
  {:else if probe === 'land'}
    <p class="hint warn">No tide data here. Tap a little further offshore.</p>
  {:else if probe === 'checking'}
    <p class="hint">Checking for tide data…</p>
  {:else if probe === 'error'}
    <p class="hint warn">Couldn't check this point (offline?).</p>
  {:else}
    <p class="hint">Tap the sea to drop a pin. Keep it slightly offshore.</p>
  {/if}
  {#if formError}<p class="warn hint">{formError}</p>{/if}
  <button class="cta" type="submit"><Icon name="plus" size={18} /> Add spot</button>
</form>

<p class="label section">Display</p>
<section class="card list">
  <div class="row">
    <span>Height offset<small>Shift to match a local tide table</small></span>
    <div class="stepper">
      <button onclick={() => setOffset(app.settings.offset - 0.1)} aria-label="Lower offset">−</button>
      <b>{app.settings.offset > 0 ? '+' : ''}{fmtH(app.settings.offset, 1)} m</b>
      <button onclick={() => setOffset(app.settings.offset + 0.1)} aria-label="Raise offset">+</button>
    </div>
  </div>
  <div class="row">
    <span>Days ahead</span>
    <div class="stepper">
      <button onclick={() => setDays(app.settings.days - 1)} aria-label="Fewer days">−</button>
      <b>{app.settings.days}</b>
      <button onclick={() => setDays(app.settings.days + 1)} aria-label="More days">+</button>
    </div>
  </div>
  <label class="row">
    <span>Daylight only<small>Hide tides between sunset and sunrise</small></span>
    <input type="checkbox" class="toggle" checked={app.settings.daylightOnly}
      onchange={(e) => app.update({ daylightOnly: e.currentTarget.checked })} />
  </label>
  <label class="row">
    <span>24-hour clock</span>
    <input type="checkbox" class="toggle" checked={app.settings.h24}
      onchange={(e) => app.update({ h24: e.currentTarget.checked })} />
  </label>
</section>

{#if !base}
<p class="label section">About</p>
<section class="card list">
  <div class="row">
    <span>Version</span>
    <span class="muted">{updater.current || '–'}</span>
  </div>
  {#if updater.newer}
    <button class="row" disabled={updater.busy} onclick={() => updater.download()}>
      <span>Ombak {updater.latest.version}</span><span class="accent">{updater.install ? updater.action : 'Update'}</span><Icon name="chevron" size={18} />
    </button>
  {:else if updater.repo}
    <button class="row" onclick={() => updater.check(true)} disabled={updater.status === 'checking'}>
      <span>Check for updates</span>
      <span class="muted">{({ checking: 'Checking…', latest: 'Up to date', error: "Couldn't reach GitHub" })[updater.status] ?? ''}</span>
    </button>
  {/if}
</section>
{/if}

<p class="foot">Heights in metres relative to mean sea level. Data: Open-Meteo Marine and Forecast APIs.</p>

<style>
  .section { margin: 8px 4px 10px; }
  .back { text-decoration: none; flex: none; }
  .spot { padding-right: 8px; }
  .pick { display: flex; align-items: center; gap: 14px; flex: 1; text-align: left; color: #fff; }
  .check {
    width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
    border: 1.5px solid #48484a; color: transparent;
  }
  .check.on { background: var(--accent); border-color: var(--accent); color: #000; }
  .nm { display: flex; flex-direction: column; }
  small { display: block; font-size: 13px; color: var(--muted); margin-top: 2px; }
  .x { width: 36px; height: 36px; border-radius: 50%; color: var(--muted); display: grid; place-items: center; }

  .form { display: flex; flex-direction: column; gap: 10px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  input:not(.toggle) {
    width: 100%; height: 48px; padding: 0 16px; border-radius: 14px; border: 1px solid transparent;
    background: #2c2c2e; color: #fff; font: inherit; font-size: 16px; outline: none;
  }
  input:not(.toggle):focus { border-color: var(--accent); }
  .hint { margin: 0 4px; font-size: 13px; color: var(--muted); }
  .hint.warn { color: var(--warn); }
  .hint.ok { color: var(--accent); }
  .cta {
    height: 50px; border-radius: 999px; background: var(--accent); color: #000; font-weight: 600; font-size: 16px;
    display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 4px;
  }

  .stepper { display: flex; align-items: center; gap: 4px; }
  .stepper button {
    width: 34px; height: 34px; border-radius: 50%; background: #2c2c2e; color: #fff; font-size: 20px; line-height: 1;
  }
  .stepper b { min-width: 64px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }

  .toggle {
    appearance: none; width: 52px; height: 32px; border-radius: 999px; background: #39393d; position: relative;
    transition: background 0.2s; flex: none; margin: 0;
  }
  .toggle::after {
    content: ''; position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%;
    background: #fff; transition: transform 0.2s;
  }
  .toggle:checked { background: var(--accent); }
  .toggle:checked::after { transform: translateX(20px); }
</style>
