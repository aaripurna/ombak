<script>
  import { app } from './state.svelte.js';
  import Icon from './Icon.svelte';
  const tabs = [
    ['today', 'Today', 'waves'],
    ['week', 'Week', 'calendar'],
    ['spot', 'Spot', 'pin'],
  ];
</script>

<nav>
  {#each tabs as [key, label, icon]}
    <button class:on={app.tab === key} onclick={() => (app.tab = key)} aria-current={app.tab === key}>
      <Icon name={icon} size={24} />
      <span>{label}</span>
    </button>
  {/each}
</nav>

<style>
  :global(body.typing) nav { display: none; }
  nav {
    position: fixed; left: 16px; right: 16px; bottom: calc(var(--safe-bottom) + 14px);
    max-width: 420px; margin: 0 auto; z-index: 10;
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 6px;
    border-radius: 999px; background: rgba(44, 44, 46, 0.72);
    backdrop-filter: blur(24px) saturate(160%); -webkit-backdrop-filter: blur(24px) saturate(160%);
    border: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  }
  button {
    height: 60px; border-radius: 999px; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 3px; color: #d1d1d6; font-size: 12px; font-weight: 500;
    transition: background 0.2s, color 0.2s;
  }
  button.on { background: rgba(0, 0, 0, 0.55); color: var(--accent); font-weight: 600; }
</style>
