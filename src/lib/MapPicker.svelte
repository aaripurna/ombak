<script>
  // OpenStreetMap picker: tap to set lat/lon (strings, so they can share the text inputs).
  import { onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';

  let { lat = $bindable(''), lon = $bindable(''), cell = null, center, spots = [] } = $props();
  let el;
  let map = $state(null);
  let L;
  let marker;
  let ring;

  onMount(() => {
    let gone = false;
    import('leaflet').then(({ default: leaflet }) => {
      if (gone) return;
      L = leaflet;
      const m = L.map(el, { zoomControl: false, attributionControl: true }).setView([center.lat, center.lon], 11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      m.attributionControl.setPrefix(false);
      for (const s of spots) {
        L.circleMarker([s.lat, s.lon], { radius: 5, color: '#000', weight: 2, fillColor: '#8e8e93', fillOpacity: 1 })
          .bindTooltip(s.name)
          .addTo(m);
      }
      m.on('click', (e) => {
        const p = e.latlng.wrap();
        lat = p.lat.toFixed(4);
        lon = p.lng.toFixed(4);
      });
      map = m;
    });
    return () => {
      gone = true;
      map?.remove();
    };
  });

  // Keep the pin in step with the fields (typed or tapped).
  $effect(() => {
    if (!map) return;
    const la = parseFloat(lat), lo = parseFloat(lon);
    const ok = Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
    if (!ok) {
      marker?.remove();
      marker = null;
      return;
    }
    if (!marker) {
      const icon = L.divIcon({ className: 'pin', iconSize: [22, 22], iconAnchor: [11, 11] });
      marker = L.marker([la, lo], { icon }).addTo(map);
    } else {
      marker.setLatLng([la, lo]);
    }
    if (!map.getBounds().contains([la, lo])) map.panTo([la, lo]);
  });

  // Where the tide data for the pin actually comes from (Open-Meteo's grid cell).
  $effect(() => {
    if (!map) return;
    ring?.remove();
    ring = null;
    if (cell && cell.km >= 1) {
      ring = L.circleMarker([cell.lat, cell.lon], { radius: 9, color: '#c8f031', weight: 2, dashArray: '3 3', fill: false })
        .bindTooltip('Tide data from here')
        .addTo(map);
    }
  });
</script>

<div class="map" bind:this={el}></div>

<style>
  .map { height: 280px; border-radius: 18px; overflow: hidden; background: #111; z-index: 0; }
  /* The map pans itself: keep the page pager from sliding when a drag starts on it. */
  .map { touch-action: none; }
  /* Dark look for the standard OSM tiles. */
  .map :global(.leaflet-tile-pane) { filter: invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.9); }
  .map :global(.leaflet-container) { background: #111; font: inherit; }
  .map :global(.pin) {
    border-radius: 50%; background: var(--accent); border: 3px solid #000;
    box-shadow: 0 0 0 6px rgba(200, 240, 49, 0.25);
  }
  .map :global(.leaflet-control-attribution) {
    background: rgba(0, 0, 0, 0.6); color: #8e8e93; font-size: 10px; border-radius: 8px 0 0 0;
  }
  .map :global(.leaflet-control-attribution a) { color: #c7c7cc; }
</style>
