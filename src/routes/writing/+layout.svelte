<script lang="ts">
  import { getContext } from 'svelte';
  import { page } from '$app/state';
  import { language } from '#lib/languages/index.ts';

  let { children } = $props();
  const app: any = getContext('app');
  // Languages written with characters have several pages, others only their letters
  const own = $derived(language(app.deck?.language));
  const tabs = $derived(!own.characters ? [] : [['/writing', 'In this deck'], ...(own.parts ? [['/writing/parts', 'Find by parts']] : []), ['/writing/letters', own.writing!.title.split(',')[0]]]);
</script>

{#if tabs.length}<nav aria-label={own.writing!.menu}>
  {#each tabs as [href, label]}<a class={['btn', { primary: page.url.pathname === href }]} aria-current={page.url.pathname === href ? 'page' : undefined} {href}>{label}</a>{/each}
</nav>{/if}
{@render children()}

<style>
  nav { display:flex; flex-wrap:wrap; gap:8px; width:100%; max-width:860px; margin:0 auto; padding:20px 24px 0; }
</style>
