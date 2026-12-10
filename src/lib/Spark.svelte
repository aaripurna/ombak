<script>
  // Small tide curve with a dot on one event (Today's "next low / next high" cards).
  let { points, from, to, mark, color = '#fff', note = '' } = $props();
  const H = 52;
  let w = $state(0);

  let pts = $derived(points.filter((p) => p.t >= from && p.t <= to));
  let range = $derived.by(() => {
    const hs = pts.map((p) => p.h);
    return { mn: Math.min(...hs), mx: Math.max(...hs) };
  });
  const x = (t) => ((t - from) / (to - from)) * w;
  const y = (h) => {
    const k = (h - range.mn) / (range.mx - range.mn || 1);
    return 6 + (1 - Math.min(1, Math.max(0, k))) * (H - 12);
  };
  let path = $derived(w && pts.length ? 'M' + pts.map((p) => `${x(p.t).toFixed(1)},${y(p.h).toFixed(1)}`).join('L') : '');
</script>

<div class="spark" bind:clientWidth={w}>
  {#if w}
    <svg width={w} height={H}>
      <path d={path} fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.6" stroke-linecap="round" />
      {#if mark}
        <circle cx={x(mark.t)} cy={y(mark.h)} r="5" fill={color} stroke="var(--card)" stroke-width="2" />
      {/if}
    </svg>
  {/if}
  {#if note}<span class="note">{note}</span>{/if}
</div>

<style>
  .spark { position: relative; height: 52px; margin-top: 6px; }
  svg { display: block; overflow: visible; }
  .note { position: absolute; right: 0; bottom: -4px; font-size: 12px; color: var(--muted); }
</style>
