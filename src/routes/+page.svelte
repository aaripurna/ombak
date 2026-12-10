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
    updater.check();
    return app.start();
  });

  // Each tab starts at the top.
  $effect(() => {
    app.tab;
    window.scrollTo(0, 0);
  });
</script>

<main class="screen">
  {#if app.tab === 'today'}
    <Today />
  {:else if app.tab === 'week'}
    <Week />
  {:else}
    <Spot />
  {/if}
</main>
<NavBar />
