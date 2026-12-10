<script>
  import '../app.css';
  import { onMount } from 'svelte';
  import { app } from '$lib/state.svelte.js';
  import { updater } from '$lib/update.svelte.js';
  import Today from '$lib/Today.svelte';
  import Week from '$lib/Week.svelte';
  import Spot from '$lib/Spot.svelte';
  import NavBar from '$lib/NavBar.svelte';

  onMount(() => {
    const stopUpdater = updater.start();
    const stopApp = app.start();
    return () => { stopUpdater(); stopApp?.(); };
  });

  // The three screens sit side by side in a horizontal scroller that snaps to one page,
  // so a swipe drags the next screen in under your finger, like a photo carousel.
  const TABS = ['today', 'week', 'spot'];
  /** @type {HTMLElement} */
  let pager;

  const pageAt = () => Math.round(pager.scrollLeft / pager.clientWidth);

  // Swiped: once the scroll settles on a page, that page is the tab.
  function settle() {
    const t = TABS[pageAt()];
    if (t && t !== app.tab) app.tab = t;
  }
  // WebViews without the scrollend event fall back to a short debounce.
  let timer;
  function onScroll() {
    if ('onscrollend' in window) return;
    clearTimeout(timer);
    timer = setTimeout(settle, 120);
  }

  // Tapped the nav bar (or app.openDay jumped to Week): slide the pager there.
  $effect(() => {
    const i = TABS.indexOf(app.tab);
    if (pager && pageAt() !== i) {
      pager.scrollTo({ left: i * pager.clientWidth, behavior: 'smooth' });
    }
  });

  // Keep the current page in place when the width changes (rotation, window resize).
  function onResize() {
    pager.scrollTo({ left: TABS.indexOf(app.tab) * pager.clientWidth });
  }
</script>

<svelte:window onresize={onResize} />

<div class="pager" bind:this={pager} onscroll={onScroll} onscrollend={settle}>
  <section class="page"><main class="screen"><Today /></main></section>
  <section class="page"><main class="screen"><Week /></main></section>
  <section class="page"><main class="screen"><Spot /></main></section>
</div>
<NavBar />

<style>
  .pager {
    position: fixed; inset: 0;
    display: flex;
    overflow-x: auto; overflow-y: hidden;
    scroll-snap-type: x mandatory;
    overscroll-behavior: none;
    scrollbar-width: none;
  }
  .pager::-webkit-scrollbar { display: none; }
  /* Each page scrolls vertically on its own and keeps its place when you come back to it. */
  .page {
    flex: 0 0 100%; height: 100%;
    overflow-y: auto; overflow-x: hidden;
    overscroll-behavior-y: none;
    scroll-snap-align: start;
    scroll-snap-stop: always; /* one page per flick, even a hard one */
  }
  .page::-webkit-scrollbar { display: none; }
</style>
