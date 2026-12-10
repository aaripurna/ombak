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
    window.visualViewport?.addEventListener('resize', onResize);
    const stopUpdater = updater.start();
    const stopApp = app.start();
    return () => {
      stopUpdater();
      stopApp?.();
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  });

  // The three screens sit side by side in a horizontal scroller that snaps to one page,
  // so a swipe drags the next screen in under your finger, like a photo carousel.
  const TABS = ['today', 'week', 'spot'];
  /** @type {HTMLElement} */
  let pager;

  const pageAt = () => Math.round(pager.scrollLeft / pager.clientWidth);

  /** Snap straight back to the current tab's page, no animation. */
  function align() {
    const want = TABS.indexOf(app.tab) * pager.clientWidth;
    if (Math.abs(pager.scrollLeft - want) > 1) pager.scrollLeft = want;
  }

  // While a text field has focus the pages stay put. Opening the keyboard resizes the WebView and
  // the browser scrolls the field into view, which would otherwise slide the pager sideways too.
  let typing = $state(false);
  const isField = (el) => el instanceof HTMLElement && el.matches('input, textarea, [contenteditable]');
  function onFocusIn(e) {
    if (isField(e.target)) typing = true;
  }
  function onFocusOut(e) {
    if (isField(e.target) && !isField(e.relatedTarget)) {
      typing = false;
      requestAnimationFrame(align);
    }
  }
  // The keyboard also hides the floating nav bar's reason to be on screen: tuck it away.
  $effect(() => {
    document.body.classList.toggle('typing', typing);
  });

  // Swiped: once the scroll settles on a page, that page is the tab.
  function settle() {
    if (typing) return align();
    const t = TABS[pageAt()];
    if (t && t !== app.tab) app.tab = t;
  }
  // WebViews without the scrollend event fall back to a short debounce.
  let timer;
  function onScroll() {
    if (typing) return align();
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

  // Keep the current page in place when the size changes (rotation, the keyboard opening).
  // Closing the keyboard with Back leaves the field focused on Android, which would keep the
  // nav bar hidden and the pages locked: when the height grows back to full, let go of the field.
  // The keyboard may shrink only the visual viewport, not the window: measure that.
  const viewH = () => window.visualViewport?.height ?? window.innerHeight;
  let fullHeight = viewH();
  let keyboardSeen = false; // only a keyboard that actually opened can "close"
  function onResize() {
    align();
    requestAnimationFrame(align);
    const h = viewH();
    if (!typing) {
      fullHeight = h;
      keyboardSeen = false;
    } else if (h < fullHeight - 120) {
      keyboardSeen = true;
    } else if (keyboardSeen) {
      keyboardSeen = false;
      /** @type {HTMLElement} */ (document.activeElement)?.blur();
    }
  }
</script>

<svelte:window onresize={onResize} />

<div class="pager" class:typing bind:this={pager} onfocusin={onFocusIn} onfocusout={onFocusOut} onscroll={onScroll} onscrollend={settle}>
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
  .pager.typing { overflow-x: hidden; } /* no swiping to another page mid-typing */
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
