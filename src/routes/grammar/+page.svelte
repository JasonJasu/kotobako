<script lang="ts">
  import { getContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '#lib/api.ts';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import Sentence from '#lib/components/Sentence.svelte';
  import { language, LANGUAGES } from '#lib/languages/index.ts';
  import { romajiToKana } from '#lib/languages/japanese/romaji.ts';

  const app: any = getContext('app');
  let points: any[] = $state([]);
  // The language of the deck, or Japanese when there is no grammar for it
  const lang = $derived(language(app.deck?.language).grammarLevels ? app.deck.language : 'Japanese');
  const levels = $derived(language(lang).grammarLevels!);
  let chosen = $state(0);
  const level = $derived(levels.some(([l]) => l === chosen) ? chosen : levels[0][0]);
  const levelName = (l: number) => levels.find(([n]) => n === l)?.[1] ?? '';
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
      const { id } = await api('/api/grammar', 'POST', { level, language: lang });
      await app.loadDecks();
      app.setDeck(id);
      goto('/');
    } catch (e: any) { message = e.message; }
    busy = false;
  }
</script>

<div class="panel-page">
  <div class="title"><h1>{lang} grammar</h1><div>{app.preview ? 'Language' : 'Add to'} <DeckPicker label={app.preview ? 'Language' : 'Add to'} /></div></div>
  <div class="actions top">
    {#each levels as [l, name]}<button class={['btn', { primary: level === l && !search }]} aria-pressed={level === l && !search} onclick={() => { chosen = l; search = ''; }}>{name}</button>{/each}
    <input bind:value={search} placeholder="Search: {language(lang).grammarHint}" aria-label="Search grammar" />
    {#if !search && !app.preview}<button class="btn" onclick={makeDeck} disabled={busy}>Study all of {levelName(level)} as a deck</button>{/if}
  </div>
  {#if message}<p class="notice bad" role="alert">{message}</p>{/if}
  {#if app.deck && app.deck.language !== lang}<p class="notice">There is no grammar for {app.deck.language} yet, so this is {lang}. Kotobako has grammar for {new Intl.ListFormat('en').format(LANGUAGES.filter((l) => language(l).grammarLevels))}.</p>{/if}
  {#each shown as p (p.pattern)}
    <section>
      <div class="head">
        <div><h2 class="jp">{p.pattern} <small>{levelName(p.level)}</small></h2><div>{p.meaning}</div><small>{p.form}</small></div>
        {#if !app.preview}<button class="btn" disabled={p.in_deck || app.deck?.language !== lang} title="Add to {app.deck?.name}" onclick={() => add(p)}>{p.in_deck ? '✓ Card' : '＋ Add'}</button>{/if}
      </div>
      {#each p.examples as e}
        <div class="ex"><div class="jp"><Sentence tokens={e.tokens} {lang} furigana={app.settings.furigana} /></div><small>{e.en}</small></div>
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
