<script lang="ts">
  import { getContext } from 'svelte';
  import { api } from '$lib/api';

  const app: any = getContext('app');
  let kanji: any[] | null = $state(null);
  $effect(() => {
    app.refresh;
    if (app.deckId) api(`/api/kanji?deck_id=${app.deckId}`).then((k) => { kanji = k; }).catch(() => { kanji = []; });
  });
</script>

<div class="panel-page">
  <h1>Kanji in {app.deck?.name ?? 'this deck'}</h1>
  {#if kanji}
    <div class="grid">
      {#each kanji as k (k.literal)}
        <a href="/kanji/{k.literal}"><span class="jp">{k.literal}</span><small>{k.meanings.split(', ')[0]}</small></a>
      {:else}<p>No kanji in this deck yet.</p>{/each}
    </div>
  {/if}
</div>

<style>
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(84px, 1fr)); gap:8px; }
  a { display:flex; flex-direction:column; align-items:center; gap:2px; padding:10px 4px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:10px; text-decoration:none; color:var(--ctp-text); min-width:0; }
  a:hover { border-color:var(--ctp-mauve); }
  .jp { font-size:32px; line-height:1.3; }
  small { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  p { grid-column:1/-1; }
</style>
