<script lang="ts">
  // Suggests cards for words that keep being looked up
  import { getContext } from 'svelte';
  import { api } from '#lib/api.ts';

  let { language, address, version, onchange }: { language: string; address: (word: string, id?: number) => string; version: number; onchange: () => void } = $props();
  const app: any = getContext('app');
  const FEW = 5;
  let words: any[] = $state([]);
  let all = $state(false);
  let busy = $state(false);
  let error = $state('');
  let done: { text: string; undo?: () => Promise<unknown> } | null = $state(null);

  $effect(() => {
    version;
    const wanted = language;
    api(`/api/searches/worth-saving?language=${encodeURIComponent(wanted)}`).then((w) => { if (wanted === language) words = w; }).catch((e) => { error = e.message; });
  });
  $effect(() => { language; done = null; });

  async function run(action: () => Promise<typeof done>) {
    busy = true; error = ''; done = null;
    try { done = await action(); onchange(); } catch (e: any) { error = e.message; }
    busy = false;
  }
  const save = (w: any) => run(async () => {
    await api('/api/dictionary', 'POST', { word: w.word, deck_id: app.deckId, entry: w.entry_id ?? undefined });
    app.loadStats(); app.bump();
    return { text: `Saved ${w.word} to ${app.deck?.name}` };
  });
  const know = (w: any) => run(async () => {
    const mark = (known: boolean) => api('/api/known', 'POST', { words: [w.word], deck_id: app.deckId, known });
    await mark(true);
    return { text: `${w.word} is marked as known`, undo: () => mark(false) };
  });
  const undo = () => { const back = done?.undo; if (back) run(async () => { await back(); return null; }); };
</script>

{#if words.length || done || error}
  <section>
    <h2>Words worth saving</h2>
    {#if words.length}<p>You've looked these up on more than one day, and they aren't cards yet.</p>{/if}
    {#each all ? words : words.slice(0, FEW) as w (`${w.word}/${w.reading}`)}
      <div class="row">
        <a href={address(w.word, w.entry_id ?? undefined)}><span class="jp word">{w.word}</span>{#if w.reading && w.reading !== w.word}{' '}<span class="jp reading">{w.reading}</span>{/if}{' '}<small>{w.translation}</small></a>
        <small>{w.days} days</small>
        <button class="btn primary" disabled={busy || !app.deckId} aria-label="Save {w.word}" onclick={() => save(w)}>Save</button>
        <button class="btn" disabled={busy || !app.deckId} aria-label="I know {w.word}" title="Stop suggesting this word, and hide it from article import" onclick={() => know(w)}>I know this</button>
      </div>
    {/each}
    {#if !all && words.length > FEW}<button class="btn" onclick={() => all = true}>Show all {words.length}</button>{/if}
    {#if done}<p class="notice" role="status">{done.text}{#if done.undo}{' '}<button class="btn" disabled={busy} onclick={undo}>Undo</button>{/if}</p>{/if}
    {#if error}<p class="notice bad" role="alert">{error}</p>{/if}
  </section>
{/if}

<style>
  section { margin-top:18px; }
  a { flex:1 1 200px; min-width:0; color:var(--ctp-subtext1); text-decoration:none; }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { color:var(--ctp-blue); }
  .row + .row { border-top:1px solid var(--ctp-surface0); }
</style>
