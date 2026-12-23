<script lang="ts">
  import { getContext } from 'svelte';
  const app: any = getContext('app');
  let { label = 'Deck' }: { label?: string } = $props();
</script>

{#if app.decks.length}
  <select aria-label={label} value={app.deckId} onchange={(e) => { const id = e.currentTarget.value; e.currentTarget.blur(); app.setDeck(id); }}>
    {#each app.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
  </select>
{/if}

<style>
  select { max-width:220px; min-width:0; padding:8px 10px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); font:500 14px var(--font-ui); cursor:pointer; text-overflow:ellipsis; }
  @media (max-width: 768px) { select { font-size:16px; max-width:170px; } }
</style>
