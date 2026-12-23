<script lang="ts">
  import { getContext } from 'svelte';
  import { page } from '$app/state';
  import { api } from '$lib/api';
  import { playWord } from '$lib/audio';
  import SpeakerIcon from '$lib/components/SpeakerIcon.svelte';
  import Strokes from '$lib/components/Strokes.svelte';

  const app: any = getContext('app');
  let kanji: any = $state(null);
  let error = $state('');
  let added: Record<string, boolean> = $state({});

  $effect(() => {
    kanji = null; error = '';
    api(`/api/kanji?char=${encodeURIComponent(page.params.char ?? '')}`).then((k) => { kanji = k; }).catch((e) => { error = e.message; });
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
        {#if readings(true)}<dt>On</dt><dd class="jp">{readings(true)}</dd>{/if}
        {#if readings(false)}<dt>Kun</dt><dd class="jp">{readings(false)}</dd>{/if}
        {#if kanji.strokes}<dt>Strokes</dt><dd>{kanji.strokes}</dd>{/if}
        {#if kanji.grade}<dt>Taught</dt><dd>{kanji.grade <= 6 ? `Grade ${kanji.grade}` : 'Secondary school or later'}</dd>{/if}
      </dl>
    </section>
    <section>
      <h2>How to write it</h2>
      <Strokes char={kanji.literal} />
    </section>
    <section>
      <h2>Common words</h2>
      {#each kanji.words as w (w.id)}
        <div class="row"><span class="text"><span class="jp word">{w.word}</span> <span class="jp">{w.reading ?? ''}</span>
            {#if w.jlpt}<small>N{w.jlpt}</small>{/if}<br><small>{w.translation}</small></span>
          <span class="actions">
            <button class="btn" aria-label="Play {w.word}" onclick={() => playWord(w.word, 'Japanese', w.reading ?? '').catch(() => {})}><SpeakerIcon /></button>
            <button class="btn" disabled={w.in_deck || added[w.id] || app.deck?.language !== 'Japanese'} onclick={() => add(w)}>{w.in_deck || added[w.id] ? '✓ Card' : '＋ Add'}</button>
          </span></div>
      {:else}<p>No common words use this kanji.</p>{/each}
    </section>
  {/if}
</div>

<style>
  .head { display:flex; gap:24px; align-items:center; flex-wrap:wrap; }
  .big { font-size:96px; line-height:1.1; color:var(--ctp-mauve); }
  dl { display:grid; grid-template-columns:auto 1fr; gap:4px 16px; }
  dt { color:var(--ctp-overlay2); }
  dd { color:var(--ctp-text); }
  .row { flex-wrap:nowrap; border-top:1px solid var(--ctp-surface0); }
  .text { min-width:0; }
  .word { font-size:19px; color:var(--ctp-text); }
  .actions { margin:0; flex-shrink:0; flex-wrap:nowrap; }
</style>
