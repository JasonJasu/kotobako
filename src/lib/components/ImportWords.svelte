<script module lang="ts">
  // Kept outside the component, so leaving the page loses neither your text nor the progress shown
  export const importer = $state({ open: false });
  let importText = $state('');
  let importProg: any = $state(null);
  let importing = $state(false);
  let importLog: { word: string; status: string; name?: string }[] = $state([]);
  let notFound: { word: string; suggestions: string[]; names: { word: string; meaning: string }[] }[] = $state([]);
  let importErrors: string[] = $state([]);
  let importConfirmed: Set<string> = $state(new Set()); // words to add without a dictionary entry
  let importMode: 'words' | 'article' = $state('words');
  let articleText = $state('');
  let articleFound = $state<{ words: any[]; owned: number } | null>(null);
  let articlePicked: Set<number> = $state(new Set());
  let articleHideEasy = $state(true);
  let articleShowKnown = $state(false);
  let articleBusy = $state(false);
  let articleMsg = $state('');
  let foundFor = '';
</script>

<script lang="ts">
  import { getContext } from 'svelte';
  import { language } from '#lib/languages/index.ts';
  import { sse } from '#lib/sse.ts';
  const app: any = getContext('app');


  // Import
  async function doImport() {
    if (!importText.trim() || !app.deckId) return;
    importing = true; importLog = []; notFound = []; importErrors = [];
    importProg = { processed: 0, total: 0, word: '' };
    const failed: string[] = [];
    try {
      const res = await fetch('/api/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words: importText, deck_id: app.deckId, confirmed: [...importConfirmed] })
      });
      for await (const d of sse(res)) {
        if (d.status === 'complete') {
          // Words that couldn't be added stay in the box to fix and retry
          importText = failed.join('\n');
          if (!failed.length) importer.open = false;
          importConfirmed = new Set();
          continue;
        }
        if (d.status === 'not_found') {
          failed.push(d.word);
          notFound = [...notFound, { word: d.word, suggestions: d.suggestions, names: d.names }];
        } else if (d.status === 'error') {
          failed.push(d.word);
          if (!importErrors.includes(d.error)) importErrors = [...importErrors, d.error];
        }
        importLog = [...importLog.slice(-20), { word: d.word, status: d.status, name: d.name }];
        importProg = d;
      }
    } catch (e: any) { importErrors = [e.message]; }
    importing = false; importProg = null;
    app.loadStats(); app.bump();
  }

  // Article import: find the new words in a text, then add the ticked ones
  const canGradeWords = $derived(app.hasLevels(app.deck?.language));
  const articleKnown = $derived((articleFound?.words ?? []).filter(w => w.known));
  const articleVisible = $derived((articleFound?.words ?? []).filter(w => !w.known && !(canGradeWords && articleHideEasy && w.difficulty_hint === 'beginner')));
  const articleChosen = $derived(articleVisible.filter(w => articlePicked.has(w.entry_id)));

  async function articleRequest(method: string, body: object) {
    articleBusy = true; articleMsg = '';
    try {
      const r = await fetch('/api/article', {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, deck_id: app.deckId })
      });
      const data = await r.json();
      if (r.ok) return data;
      articleMsg = data.error ?? 'Something went wrong';
    } catch { articleMsg = 'Something went wrong'; }
    finally { articleBusy = false; }
    return null;
  }
  async function findArticleWords() {
    articlePicked = new Set();
    articleFound = await articleRequest('POST', { text: articleText });
  }
  async function addArticleWords() {
    const chosen = articleChosen;
    const res = await articleRequest('PUT', { words: chosen.map(({ word, entry_id, sentence }) => ({ word, entry_id, sentence })) });
    if (!res || !articleFound) return;
    const done = new Set(chosen.map(w => w.entry_id));
    articleFound = { words: articleFound.words.filter(w => !done.has(w.entry_id)), owned: articleFound.owned + done.size };
    articlePicked = new Set();
    articleMsg = `✓ Added ${res.added} card${res.added === 1 ? '' : 's'}`;
    app.loadStats(); app.bump();
  }
  async function setKnown(words: any[], known: boolean) {
    articleMsg = '';
    const names = new Set(words.map(w => w.word));
    const r = await fetch('/api/known', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words: [...names], deck_id: app.deckId, known })
    }).catch(() => null);
    if (!r?.ok) { articleMsg = 'Could not save that, please try again'; return; }
    if (!articleFound) return;
    articleFound = { ...articleFound, words: articleFound.words.map(w => names.has(w.word) ? { ...w, known } : w) };
    articlePicked = new Set([...articlePicked].filter(id => !words.some(w => w.entry_id === id)));
  }
  function togglePick(id: number) {
    const next = new Set(articlePicked);
    next.has(id) ? next.delete(id) : next.add(id);
    articlePicked = next;
  }
  // Results belong to one deck
  $effect(() => { if (app.deckId !== foundFor) { articleFound = null; articleMsg = ''; foundFor = app.deckId; } });

  function useSuggestion(original: string, replacement: string) {
    importText = importText.split('\n').map(w => w.trim() === original ? replacement : w).join('\n');
    notFound = notFound.filter(w => w.word !== original);
  }
  function addAnyway(word: string) {
    importConfirmed = new Set([...importConfirmed, word]);
    notFound = notFound.filter(w => w.word !== word);
  }
</script>

<div class="import">
  <div class="actions">
    <button class={['btn', { primary: importMode === 'words' }]} aria-pressed={importMode === 'words'} onclick={() => importMode = 'words'}>Word list</button>
    <button class={['btn', { primary: importMode === 'article' }]} aria-pressed={importMode === 'article'} onclick={() => importMode = 'article'}>Article</button>
  </div>
  {#if importMode === 'article'}
    {#if !articleFound}
      <textarea bind:value={articleText} placeholder="Paste an article, lyrics, a chat…" rows="8"></textarea>
      {#if app.deck && !app.hasPack(app.deck.language)}
        {#if app.managesPacks}<a class="btn" href="/dictionary#dictionaries">Install the {app.deck.language} dictionary first →</a>{:else}<p>There is no {app.deck.language} dictionary here yet. Ask an admin to install one.</p>{/if}
      {/if}
      <button class="btn primary" onclick={findArticleWords} disabled={!articleText.trim() || articleBusy}>
        {articleBusy ? 'Reading…' : 'Find new words'}
      </button>
    {:else}
      <div class="meta">{articleFound.words.length - articleKnown.length} new · {articleFound.owned} already in this deck</div>
      {#if canGradeWords}
        <label class="article-opt"><input type="checkbox" bind:checked={articleHideEasy} /> Hide easy words</label>
      {/if}
      <div class="actions">
        <button class="btn" onclick={() => articlePicked = new Set(articleVisible.map(w => w.entry_id))}>Tick all</button>
        <button class="btn" onclick={() => articlePicked = new Set()}>Untick all</button>
        <button class="btn" onclick={() => { articleFound = null; articleMsg = ''; }}>← Edit text</button>
      </div>
      <div class="article-words">
        {#each articleVisible as w (w.entry_id)}
          <div class="found">
          <label title={w.sentence}>
            <input type="checkbox" checked={articlePicked.has(w.entry_id)} onchange={() => togglePick(w.entry_id)} />
            <span class="word jp">{w.word}</span>
            {#if w.reading && w.reading !== w.word}<span class="jp">{w.reading}</span>{/if}
            {#if w.count > 1}<span class="times">×{w.count}</span>{/if}
            <div>{w.translation}</div>
          </label>
          <button class="btn" title="Hide this word from now on" onclick={() => setKnown([w], true)}>I know this</button>
          </div>
        {:else}
          <div class="meta">No new words to show</div>
        {/each}
      </div>
      <button class="btn primary" onclick={addArticleWords} disabled={!articleChosen.length || articleBusy}>
        {articleBusy ? 'Adding…' : `Add ${articleChosen.length} card${articleChosen.length === 1 ? '' : 's'}`}
      </button>
      {#if articleChosen.length > 1}
        <button class="btn" disabled={articleBusy} onclick={() => setKnown(articleChosen, true)}>I know these {articleChosen.length}</button>
      {/if}
      {#if articleKnown.length}
        <button class="btn" onclick={() => articleShowKnown = !articleShowKnown}>
          {articleShowKnown ? '▾' : '▸'} {articleKnown.length} known word{articleKnown.length === 1 ? '' : 's'} hidden
        </button>
        {#if articleShowKnown}
          <div class="actions">
            {#each articleKnown as w (w.entry_id)}
              <button class="btn jp" title="Click to stop hiding this word" onclick={() => setKnown([w], false)}>{w.word} ✕</button>
            {/each}
          </div>
        {/if}
      {/if}
    {/if}
    {#if articleMsg}<div class="meta" role="status">{articleMsg}</div>{/if}
  {:else}
  <textarea bind:value={importText}
    placeholder="不審者　極寒　爽やか&#10;One per line, or separated by spaces or commas" rows="5"></textarea>
  <div class="meta">Looked up in the {app.deck?.language ?? ''} dictionary. Words you already have are skipped.{#if language(app.deck?.language ?? '').readings}{' '}To pick a reading, write <span class="jp">辛い（からい）</span>.{/if}</div>
  {#if app.deck && !app.hasPack(app.deck.language)}
    {#if app.managesPacks}<a class="btn" href="/dictionary#dictionaries">Install the {app.deck.language} dictionary first →</a>{:else}<p>There is no {app.deck.language} dictionary here yet. Ask an admin to install one.</p>{/if}
  {/if}
  {#if importProg}
    <div class="prog-wrap">
      <div class="prog-bar"><div class="prog-fill" style="width:{importProg.total ? importProg.processed/importProg.total*100 : 0}%"></div></div>
      <div class="prog-status">
        <span class="jp prog-word">{importProg.word}</span>
        <span>{importProg.processed}/{importProg.total}</span>
      </div>
    </div>
  {:else}
    <button class="btn primary" onclick={doImport} disabled={!importText.trim()}>Create flashcards</button>
  {/if}
  {#if importLog.length}
    <div class="import-log">
      {#each importLog.slice().reverse() as l}
        <div class={['log-line', { 'log-skip': l.status==='skipped', 'log-err': l.status==='error', 'log-spell': l.status==='not_found' }]}>
          {l.status==='done'?'✓':l.status==='skipped'?'⟳':l.status==='not_found'?'?':'✗'} {l.word}{l.name ? ` · name: ${l.name}` : ''}
        </div>
      {/each}
    </div>
  {/if}
  {#each importErrors as err}<div class="notice bad">{err}</div>{/each}
  {#if notFound.length && !importing}
    <div class="spell-warnings">
      {#each notFound as nf}
        <div class="spell-warn-item">
          <div class="spell-warn-word jp">「{nf.word}」 isn't in the dictionary</div>
          <div class="actions">
            {#each nf.suggestions as s}
              <button class="btn" onclick={() => useSuggestion(nf.word, s)}>{s}</button>
            {/each}
            {#each nf.names as n}
              <button class="btn" title={n.meaning} onclick={() => useSuggestion(nf.word, n.word)}>{n.word} · name</button>
            {/each}
            <button class="btn" onclick={() => addAnyway(nf.word)}>Add blank card</button>
          </div>
        </div>
      {/each}
      <div class="meta">Pick a fix for each word, then create the cards again.</div>
    </div>
  {/if}
  {/if}
</div>

<style>
  textarea { width:100%; padding:10px; background:var(--ctp-base); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); font:16px/1.7 var(--font-jp); resize:vertical; }
  .import { display:flex; flex-direction:column; gap:12px; }
  .import :global(.actions) { margin-top:0; }
  .import > .btn { align-self:flex-start; }
  .meta { font-size:13px; }
  .article-opt { display:flex; align-items:center; gap:8px; }
  .article-words { display:flex; flex-direction:column; max-height:50vh; overflow-y:auto; border:1px solid var(--ctp-surface0); border-radius:8px; }
  .article-words > .meta { padding:12px; }
  .found { display:flex; align-items:center; gap:10px; padding:9px 12px; }
  .found + .found { border-top:1px solid var(--ctp-surface0); }
  .found label { flex:1; min-width:0; display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; cursor:pointer; }
  .found label div { flex-basis:100%; font-size:14px; }
  .word { font-size:19px; color:var(--ctp-text); }
  .times { font-size:13px; color:var(--ctp-green); }
  .prog-bar { height:6px; background:var(--ctp-surface0); border-radius:3px; overflow:hidden; }
  .prog-fill { height:100%; background:var(--ctp-mauve); transition:width .3s; }
  .prog-status { display:flex; justify-content:space-between; margin-top:5px; font-size:13px; }
  .import-log { max-height:150px; overflow-y:auto; font:14px/1.7 var(--font-jp); }
  .log-line { color:var(--ctp-green); }
  .log-skip { color:var(--ctp-yellow); }
  .log-err { color:var(--ctp-red); }
  .log-spell { color:var(--ctp-peach); }
  .spell-warnings { display:flex; flex-direction:column; gap:10px; }
  .spell-warn-item { padding:10px 12px; border:1px solid var(--ctp-surface1); border-left:3px solid var(--ctp-yellow); border-radius:8px; }
  .spell-warn-word { margin-bottom:8px; font-size:15px; color:var(--ctp-text); }
</style>
