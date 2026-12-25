<script lang="ts">
  import { getContext } from 'svelte';
  import { api } from '#lib/api.ts';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import Letters from '#lib/components/Letters.svelte';
  import { language } from '#lib/languages/index.ts';

  const app: any = getContext('app');
  let kanji: any[] | null = $state(null);
  const own = $derived(language(app.deck?.language));
  $effect(() => {
    app.refresh;
    if (app.deckId && own.characters) api(`/api/kanji?deck_id=${app.deckId}`).then((k) => { kanji = k; }).catch(() => { kanji = []; });
  });
</script>

{#if own.writing && !own.characters}
  {#key own}<Letters writing={own.writing} lang={app.deck.language} />{/key}
{:else}
<div class="panel-page">
  <div class="top"><h1>{own.writing?.menu ?? 'Characters'} in {app.preview ? 'the sample' : 'your'} deck</h1><DeckPicker /></div>
  {#if kanji}
    <div class="grid">
      {#each kanji as k (k.literal)}
        <a href="/writing/{k.literal}"><span class="jp">{k.literal}</span><small>{k.meanings.split(', ')[0]}</small></a>
      {:else}<p>No {own.characters} in this deck yet.</p>{/each}
    </div>
  {/if}
</div>
{/if}

<style>
  .top { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 14px; margin-bottom:16px; }
  .top h1 { margin:0; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(84px, 1fr)); gap:8px; }
  a { display:flex; flex-direction:column; align-items:center; gap:2px; padding:10px 4px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:10px; text-decoration:none; color:var(--ctp-text); min-width:0; }
  a:hover { border-color:var(--ctp-mauve); }
  .jp { font-size:32px; line-height:1.3; }
  small { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  p { grid-column:1/-1; }
</style>
