<script lang="ts">
  import { getContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '#lib/api.ts';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import Sentence from '#lib/components/Sentence.svelte';
  import { romajiToKana } from '#lib/languages/japanese/romaji.ts';

  const app: any = getContext('app');
  let points: any[] = $state([]);
  let level = $state(5);
  let search = $state('');
  let message = $state('');
  let busy = $state(false);

  $effect(() => {
    app.refresh;
    if (app.deckId) api(`/api/grammar?deck_id=${app.deckId}`).then((p) => { points = p; }).catch((e) => { message = e.message; });
  });
  const shown = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return points.filter((p) => p.level === level);
    const kana = romajiToKana(q);
    return points.filter((p) => p.pattern.includes(q) || p.meaning.toLowerCase().includes(q) || (kana && p.pattern.includes(kana)));
  });

  async function add(p: any) {
    message = '';
    try { await api('/api/grammar', 'POST', { pattern: p.pattern, deck_id: app.deckId }); app.bump(); app.loadStats(); }
    catch (e: any) { message = e.message; }
  }
  async function makeDeck() {
    busy = true; message = '';
    try {
      const { id } = await api('/api/grammar', 'POST', { level });
      await app.loadDecks();
      app.setDeck(id);
      goto('/');
    } catch (e: any) { message = e.message; }
    busy = false;
  }
</script>

<div class="panel-page">
  <div class="title"><h1>Japanese grammar</h1><div>Add to <DeckPicker label="Add to" /></div></div>
  <div class="actions top">
    {#each [5, 4, 3] as l}<button class={['btn', { primary: level === l && !search }]} aria-pressed={level === l && !search} onclick={() => { level = l; search = ''; }}>N{l}</button>{/each}
    <input bind:value={search} placeholder="Search: tekara, must, なら…" aria-label="Search grammar" />
    {#if !search}<button class="btn" onclick={makeDeck} disabled={busy}>Study all of N{level} as a deck</button>{/if}
  </div>
  {#if message}<p class="notice bad" role="alert">{message}</p>{/if}
  {#each shown as p (p.pattern)}
    <section>
      <div class="head">
        <div><h2 class="jp">{p.pattern} <small>N{p.level}</small></h2><div>{p.meaning}</div><small>{p.form}</small></div>
        <button class="btn" disabled={p.in_deck || app.deck?.language !== 'Japanese'} title="Add to {app.deck?.name}" onclick={() => add(p)}>{p.in_deck ? '✓ Card' : '＋ Add'}</button>
      </div>
      {#each p.examples as e}
        <div class="ex"><div class="jp"><Sentence tokens={e.tokens} lang="Japanese" furigana={app.settings.furigana} /></div><small>{e.en}</small></div>
      {/each}
    </section>
  {:else}{#if points.length}<p>No grammar points match.</p>{/if}{/each}
</div>

<style>
  .title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 14px; margin-bottom:16px; }
  .title h1 { margin:0; }
  .top { margin:0 0 14px; }
  .top input { flex:1; min-width:160px; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; }
  .head .btn { flex-shrink:0; }
  h2 { font-size:20px !important; margin-bottom:2px !important; }
  .ex { margin-top:10px; padding-left:12px; border-left:2px solid var(--ctp-surface1); }
  .ex .jp { font-size:17px; line-height:2; color:var(--ctp-text); }
</style>
