<script lang="ts">
  import { getContext } from 'svelte';
  import { page } from '$app/state';
  import { api } from '#lib/api.ts';
  import { record } from '#lib/activity.ts';
  import { playWord } from '#lib/audio.ts';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import SpeakerIcon from '#lib/components/SpeakerIcon.svelte';
  import Strokes from '#lib/components/Strokes.svelte';
  import { language } from '#lib/languages/index.ts';

  const app: any = getContext('app');
  let kanji: any = $state(null);
  let error = $state('');
  let added: Record<string, boolean> = $state({});

  let shown = '';
  $effect(() => {
    const char = page.params.char ?? '', deckId = app.deckId;
    if (char !== shown) { kanji = null; shown = char; }
    error = ''; added = {};
    const current = () => char === page.params.char && deckId === app.deckId; // not an answer for the page or deck before
    api(`/api/kanji?char=${encodeURIComponent(char)}&deck_id=${deckId}`)
      .then((k) => {
        if (!current()) return;
        if (kanji?.literal !== k.literal) record({ kind: 'kanji', detail: k.literal, language: k.language });
        kanji = k;
      }).catch((e) => { if (current()) error = e.message; });
  });
  // On readings are written in katakana, kun readings in hiragana
  const readings = (on: boolean) => kanji.readings.split('、').filter((r: string) => /[\u30A1-\u30F6]/.test(r) === on).join('、');

  async function add(w: any) {
    try {
      await api('/api/dictionary', 'POST', { word: w.word, deck_id: app.deckId, entry: w.id });
      added[w.id] = true;
      app.bump(); app.loadStats();
    } catch (e: any) { error = e.message; }
  }
</script>

<div class="panel-page">
  {#if error}<p class="notice bad">{error}</p>{/if}
  {#if kanji}
    <section class="head">
      <div class="big jp">{kanji.literal}</div>
      <dl>
        <dt>Meaning</dt><dd>{kanji.meanings}</dd>
        {#if kanji.language !== 'Japanese'}<dt>Reading</dt><dd>{kanji.readings}</dd>
        {:else}{#if readings(true)}<dt>On</dt><dd class="jp">{readings(true)}</dd>{/if}
        {#if readings(false)}<dt>Kun</dt><dd class="jp">{readings(false)}</dd>{/if}{/if}
        {#each kanji.written as w}<dt>{w.label}</dt><dd class="jp written">{#each w.characters as c}<a href="/writing/{c}">{c}</a>{/each}</dd>{/each}
        {#if kanji.strokes}<dt>Strokes</dt><dd>{kanji.strokes}</dd>{/if}
        {#if kanji.grade}<dt>Taught</dt><dd>{kanji.grade <= 6 ? `Grade ${kanji.grade}` : 'Secondary school or later'}</dd>{/if}
      </dl>
    </section>
    <!-- Each language has its own drawings: 直 isn't written the same in Japan and China -->
    {#if language(kanji.language).strokes}<section>
      <h2>How to write it</h2>
      <Strokes char={kanji.literal} lang={kanji.language} />
    </section>{/if}
    <section>
      <div class="title"><h2>Common words</h2>{#if !app.preview}<div>Add to <DeckPicker label="Add words to" /></div>{/if}</div>
      {#each kanji.words as w (w.id)}
        <div class="row"><span class="text"><span class="jp word">{w.word}</span> <span class="jp">{w.reading ?? ''}</span>
            {#if w.level}<small>{w.level}</small>{/if}<br><small>{w.translation}</small></span>
          <span class="actions">
            <button class="btn" aria-label="Play {w.word}" onclick={() => playWord(w.word, kanji.language, w.reading ?? '').catch(() => {})}><SpeakerIcon /></button>
            {#if !app.preview}<button class="btn" disabled={w.in_deck || added[w.id] || app.deck?.language !== kanji.language} onclick={() => add(w)}>{w.in_deck || added[w.id] ? '✓ Card' : '＋ Add'}</button>{/if}
          </span></div>
      {:else}<p>No common words use it.</p>{/each}
    </section>
  {/if}
</div>

<style>
  .title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px 12px; margin-bottom:8px; }
  .title h2 { margin:0; }
  .head { display:flex; gap:24px; align-items:center; flex-wrap:wrap; }
  .big { font-size:96px; line-height:1.1; color:var(--ctp-mauve); }
  dl { display:grid; grid-template-columns:auto 1fr; gap:4px 16px; }
  dt { color:var(--ctp-overlay2); }
  dd { color:var(--ctp-text); }
  .written { display:flex; flex-wrap:wrap; gap:4px 14px; }
  .written a { font-size:20px; line-height:1.3; color:var(--ctp-blue); }
  .row { flex-wrap:nowrap; border-top:1px solid var(--ctp-surface0); }
  .text { min-width:0; }
  .word { font-size:19px; color:var(--ctp-text); }
  .actions { margin:0; flex-shrink:0; flex-wrap:nowrap; }
</style>
