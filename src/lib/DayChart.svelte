<script>
  // Full-day tide curve: night shading, a lime window around the featured low, event dots.
  import { hourLabel } from './format.js';
  let { day, events, focus, now, h24 } = $props();
  const H = 150, PAD_T = 14, PAD_B = 10;
  const DAY = 24 * 3600 * 1000;
  let w = $state(0);

  let start = $derived(day.t);
  let range = $derived.by(() => {
    const pad = (day.max - day.min) * 0.12 || 0.1;
    return { mn: day.min - pad, mx: day.max + pad };
  });
  const x = (t) => ((t - start) / DAY) * w;
  const y = (h) => PAD_T + (1 - (h - range.mn) / (range.mx - range.mn)) * (H - PAD_T - PAD_B);
  let path = $derived(
    w ? 'M' + day.points.map((p) => `${x(p.t).toFixed(1)},${y(p.h).toFixed(1)}`).join('L') : ''
  );
  let area = $derived(path ? `${path}L${x(day.points.at(-1).t).toFixed(1)},${H}L0,${H}Z` : '');
  const HOUR = 3600 * 1000;
</script>

<div class="chart" bind:clientWidth={w}>
  {#if w}
    <svg width={w} height={H}>
      <defs>
        <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.08" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
      </defs>
      {#if day.rise}
        <rect x="0" y="0" width={Math.max(0, x(day.rise))} height={H} fill="rgba(0,0,0,0.35)" />
        <rect x={x(day.set)} y="0" width={Math.max(0, w - x(day.set))} height={H} fill="rgba(0,0,0,0.35)" />
      {/if}
      {#if focus?.kind === 'low'}
        <rect x={x(focus.t - HOUR)} y={PAD_T - 6} width={x(focus.t + HOUR / 2) - x(focus.t - HOUR)}
          height={H - PAD_T + 6} rx="6" fill="var(--accent)" fill-opacity="0.12" />
      {/if}
      {#if range.mn < 0 && range.mx > 0}
        <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.18)" stroke-dasharray="2 4" />
      {/if}
      <path d={area} fill="url(#fill)" />
      <path d={path} fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" />
      {#if now >= start && now < start + DAY}
        <line x1={x(now)} x2={x(now)} y1="0" y2={H} stroke="rgba(255,255,255,0.35)" stroke-width="1" />
      {/if}
      {#each events as e (e.t)}
        {#if e !== focus}
          <circle cx={x(e.t)} cy={y(e.h)} r="3.5" fill={e.isDay ? '#fff' : 'var(--muted)'} />
        {/if}
      {/each}
      {#if focus}
        <circle cx={x(focus.t)} cy={y(focus.h)} r="6" fill="var(--accent)" stroke="var(--card)" stroke-width="2.5" />
      {/if}
    </svg>
  {/if}
  <div class="axis">
    {#each [0, 6, 12, 18] as hr}
      <span style="left: {(hr / 24) * 100}%">{hourLabel(hr, h24)}</span>
    {/each}
  </div>
</div>

<style>
  .chart { margin-top: 18px; }
  svg { display: block; overflow: visible; }
  .axis { position: relative; height: 18px; margin-top: 10px; font-size: 12px; color: var(--muted); }
  .axis span { position: absolute; white-space: nowrap; }
  .axis span:not(:first-child) { transform: translateX(-50%); }
</style>
