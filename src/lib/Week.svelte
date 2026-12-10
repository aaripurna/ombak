<script>
  import { app } from './state.svelte.js';
  import { timeStr, dayShort, fmtH } from './format.js';
  import DayChart from './DayChart.svelte';
  import Icon from './Icon.svelte';

  let d = $derived(app.data);
  let h24 = $derived(app.settings.h24);
  let mode = $derived(app.weekMode);

  const featured = (day) =>
    mode === 'highs' ? day.highestHigh : (day.bestLow ?? (app.settings.daylightOnly ? null : day.lowestLow));

  let pills = $derived.by(() => {
    if (!d) return [];
    const vals = d.days.map(featured).filter(Boolean).map((e) => e.h);
    const mn = Math.min(...vals), mx = Math.max(...vals);
    return d.days.map((day) => {
      const e = featured(day);
      const k = !e ? 0 : mode === 'highs' ? (e.h - mn) / (mx - mn || 1) : (mx - e.h) / (mx - mn || 1);
      return { day, e, k };
    });
  });

  let day = $derived(d?.days.find((x) => x.date === app.selectedDate) ?? d?.today);
  let focus = $derived(day ? featured(day) : null);
  let rows = $derived(
    day
      ? day.events.filter(
          (e) =>
            (mode === 'all' || e.kind === (mode === 'highs' ? 'high' : 'low')) &&
            (!app.settings.daylightOnly || e.isDay)
        )
      : []
  );

  let caption = $derived.by(() => {
    if (!focus) return mode === 'highs' ? 'No high tide in daylight' : 'No low tide in daylight';
    const word = focus.kind === 'low' ? 'low' : 'high';
    if (focus.isDay) return `Daylight ${word} at ${timeStr(focus.t, h24)}`;
    return `${word[0].toUpperCase() + word.slice(1)} at ${timeStr(focus.t, h24)}, in the dark`;
  });

  function scrollIntoView(node, selected) {
    $effect(() => {
      // Scroll only the strip: scrollIntoView would also slide the page pager over to Week.
      if (!selected()) return;
      const strip = node.parentElement;
      strip.scrollTo({ left: node.offsetLeft - (strip.clientWidth - node.offsetWidth) / 2, behavior: 'smooth' });
    });
  }
</script>

<header class="top">
  <div>
    <h1>{app.spot?.name ?? 'Week'}</h1>
    <p class="sub">{d ? `Next ${d.days.length} days` : 'Loading…'}</p>
  </div>
  <button class="round" class:spin={app.loading} onclick={() => app.refresh(true)} aria-label="Refresh">
    <Icon name="refresh" size={22} />
  </button>
</header>

<div class="seg" role="tablist">
  {#each [['lows', 'Lows'], ['highs', 'Highs'], ['all', 'All']] as [key, label]}
    <button role="tab" aria-selected={mode === key} class:on={mode === key} onclick={() => (app.weekMode = key)}>
      {label}
    </button>
  {/each}
</div>

{#if d && day}
  <div class="pills">
    {#each pills as p (p.day.date)}
      {@const sel = p.day.date === day.date}
      <button class="pill" class:sel onclick={() => (app.selectedDate = p.day.date)}
        use:scrollIntoView={() => p.day.date === day.date}>
        <span class="pd">{dayShort(p.day.t)}</span>
        <span class="pb"><i style="height: {8 + p.k * 30}px"></i></span>
        <span class="pv">{p.e ? fmtH(p.e.h, 1) : '–'}</span>
      </button>
    {/each}
  </div>

  <section class="card">
    <p class="label">{dayShort(day.t)} {mode === 'highs' ? 'highest' : 'lowest'}</p>
    {#if focus}
      <p class="big">{fmtH(focus.h)}<span class="unit">m</span></p>
    {:else}
      <p class="big muted">–</p>
    {/if}
    <p class="caption">{caption}</p>
    <DayChart {day} events={rows} {focus} now={d.now} {h24} />
  </section>

  <section class="card list">
    {#each rows as e (e.t)}
      <div class="row">
        <span>{e.kind === 'low' ? 'Low' : 'High'}</span>
        <span class:muted={e.isDay} class:warn={!e.isDay}>
          {timeStr(e.t, h24)}{e.isDay ? '' : ' · dark'}
        </span>
        <span class="h">{fmtH(e.h)} m</span>
      </div>
    {:else}
      <div class="row"><span class="muted">No tides match this filter</span></div>
    {/each}
    {#if day.rise}
      <div class="row"><span>Sunrise</span><span class="muted">{timeStr(day.rise, h24)}</span></div>
      <div class="row"><span>Sunset</span><span class="muted">{timeStr(day.set, h24)}</span></div>
    {/if}
  </section>

  <p class="foot">Tip: arrive 30–60 min before low tide and head back before it turns.</p>
{:else if app.error}
  <div class="card"><p class="warn">{app.error}</p></div>
{/if}

<style>
  .seg {
    display: grid; grid-template-columns: repeat(3, 1fr); padding: 4px; margin-bottom: 16px;
    background: var(--card); border-radius: 999px;
  }
  .seg button { height: 40px; border-radius: 999px; font-size: 16px; font-weight: 500; color: #fff; }
  .seg button.on { background: #48484a; font-weight: 600; }

  .pills {
    position: relative; /* offsetLeft of the pills is measured from here */
    display: flex; gap: 8px; overflow-x: auto; margin: 0 -20px 16px; padding: 0 20px;
    scrollbar-width: none; scroll-snap-type: x proximity;
    overscroll-behavior-x: contain; /* reaching the end of the strip doesn't flip the page */
  }
  .pills::-webkit-scrollbar { display: none; }
  .pill {
    flex: 0 0 68px; height: 128px; border-radius: 24px; background: var(--card); scroll-snap-align: center;
    display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 14px 0 12px;
    transition: background 0.2s, color 0.2s;
  }
  .pill.sel { background: var(--accent); color: #000; }
  .pd { font-size: 14px; color: var(--muted); }
  .sel .pd { color: #000; }
  .pb { height: 40px; display: flex; align-items: center; }
  .pb i { display: block; width: 6px; border-radius: 3px; background: #8e8e93; }
  .sel .pb i { background: #000; }
  .pv { font-size: 20px; font-weight: 600; letter-spacing: -0.02em; }

  .big { font-size: 72px; font-weight: 700; letter-spacing: -0.05em; line-height: 1; margin: 8px 0 0; }
  .big .unit { font-size: 28px; letter-spacing: 0; margin-left: 8px; font-weight: 500; color: var(--muted); }
  .caption { color: var(--muted); font-size: 16px; margin: 14px 0 0; }
  .row .h { min-width: 72px; text-align: right; font-variant-numeric: tabular-nums; }
</style>
