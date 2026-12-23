<script lang="ts">
  import { page } from '$app/state';
  let { children } = $props();
  const TABS = [['/kanji', 'In this deck'], ['/kanji/parts', 'Find by parts'], ['/kanji/kana', 'Kana tables']];
</script>

<nav aria-label="Kanji and kana">
  {#each TABS as [href, label]}<a class={['btn', { primary: page.url.pathname === href }]} aria-current={page.url.pathname === href ? 'page' : undefined} {href}>{label}</a>{/each}
</nav>
{@render children()}

<style>
  nav { display:flex; flex-wrap:wrap; gap:8px; width:100%; max-width:860px; margin:0 auto; padding:20px 24px 0; }
</style>
