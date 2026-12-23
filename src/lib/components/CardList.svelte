<script lang="ts">
  import { getContext, untrack } from 'svelte';
  import { api } from '$lib/api';
  import { formatDays } from '$lib/srs';
  import { romajiToKana, toHiragana } from '$lib/romaji';

  const app: any = getContext('app');
  const PAGE = 100;
  type Draft = { word: string; reading: string; meaning: string; translation: string; examples: string };

  let cards: any[] = $state([]);
  let loading = $state(true);
  let search = $state('');
  let shown = $state(PAGE);
  let open: string | null = $state(null);
  let drafts: Record<string, Draft> = $state({});
  let saving = $state(false);
  let error = $state('');
  let trashed: any = $state(null); // the card just deleted, for the undo link

  $effect(() => {
    app.refresh;
    const id = app.deckId;
    if (!id) return;
    untrack(async () => {
      try {
        const rows = await api(`/api/cards?deck_id=${id}`);
        if (id === app.deckId) cards = rows;
      } catch (e: any) { error = e.message; }
      loading = false;
    });
  });
  $effect(() => { search; app.deckId; shown = PAGE; });

  const filtered = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    const kana = romajiToKana(q);
    return cards.filter((c) => c.word.toLowerCase().includes(q) || c.reading?.includes(q) || c.meaning?.toLowerCase().includes(q)
      || c.translation?.toLowerCase().includes(q) || (kana && c.reading && toHiragana(c.reading).startsWith(kana)));
  });

  const original = (c: any): Draft => ({
    word: c.word, reading: c.reading ?? '', meaning: c.meaning ?? '', translation: c.translation ?? '', examples: c.examples.join('\n\n')
  });
  function toggle(c: any) {
    open = open === c.id ? null : c.id;
    if (open) drafts[c.id] ??= original(c);
    error = '';
  }
  const changed = (c: any) => JSON.stringify(drafts[c.id]) !== JSON.stringify(original(c));

  async function save(c: any) {
    saving = true; error = '';
    const d = drafts[c.id];
    const fields = { ...d, word: d.word.trim(), examples: d.examples.split(/\n\s*\n/).map((e) => e.trim()).filter(Boolean) };
    try {
      await api(`/api/cards/${c.id}`, 'PATCH', fields);
      Object.assign(c, fields);
      drafts[c.id] = original(c);
      app.bump();
    } catch (e: any) { error = e.message; }
    saving = false;
  }
  async function forget(c: any) {
    try { await api(`/api/cards/${c.id}?action=mark-forgotten`, 'POST', {}); app.bump(); app.loadStats(); }
    catch (e: any) { error = e.message; }
  }
  async function remove(c: any) {
    try {
      await api(`/api/cards?id=${c.id}`, 'DELETE');
      cards = cards.filter((x) => x.id !== c.id);
      app.cardDeleted(c.id);
      trashed = c; error = '';
    } catch (e: any) { error = e.message; }
  }
  async function undoRemove() {
    try { await api('/api/cards/trash', 'POST', { id: trashed.id }); trashed = null; app.bump(); app.loadStats(); }
    catch (e: any) { error = e.message; }
  }

  function due(c: any) {
    if (c.last_quality < 0) return 'new';
    const days = Math.ceil((c.due_date - Date.now() / 1000) / 86400);
    return days <= 0 || c.learning ? 'due' : formatDays(days);
  }
  // Show more cards as the end of the list scrolls into view
  function more(node: HTMLElement) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) shown += PAGE; }, { rootMargin: '300px' });
    io.observe(node);
    return { destroy: () => io.disconnect() };
  }
</script>

<div class="manage-inner">
  <div class="manage-search-row">
    <input class="search-input" bind:value={search} placeholder="Word, romaji or English…" aria-label="Filter cards" />
    <span class="manage-count">{filtered.length}</span>
  </div>
  {#if trashed}<div class="mc-note" role="status">Deleted <span class="jp">{trashed.word}</span> <button class="btn" onclick={undoRemove}>Undo</button></div>{/if}
  {#if error}<div class="mc-err" role="alert">{error}</div>{/if}
  {#if loading}
    <div class="manage-loading">Loading…</div>
  {:else}
    <div class="mc-list">
      {#each filtered.slice(0, shown) as c (c.id)}
        <div class="mc-item" class:mc-item-open={open === c.id}>
          <button class="mc-row" aria-expanded={open === c.id} onclick={() => toggle(c)}>
            <span class="mc-main">
              <span class="mc-word jp">{c.word}</span>
              {#if c.reading && c.reading !== c.word}<span class="mc-reading jp">{c.reading}</span>{/if}
              {#if c.translation || c.meaning}<span class="mc-gloss">{c.translation || c.meaning}</span>{/if}
            </span>
            <span class="mc-badges"><span class="mc-badge" class:hot={['due', 'new'].includes(due(c))}>{due(c)}</span></span>
          </button>
          {#if open === c.id && drafts[c.id]}
            <form class="mc-detail" onsubmit={(e) => { e.preventDefault(); save(c); }}>
              <label>Word<input class="jp" bind:value={drafts[c.id].word} required /></label>
              <label>Reading<input class="jp" bind:value={drafts[c.id].reading} /></label>
              <label>Meaning<textarea rows="3" bind:value={drafts[c.id].meaning}></textarea></label>
              <label>Short translation<input bind:value={drafts[c.id].translation} /></label>
              <label>Examples <small>blank line between sentences, translation below each</small>
                <textarea class="jp" rows="5" bind:value={drafts[c.id].examples}></textarea></label>
              <button class="btn primary" disabled={saving || !changed(c) || !drafts[c.id].word.trim()}>{saving ? 'Saving…' : 'Save changes'}</button>
              <div class="mc-srs">{c.word_class} · {c.difficulty_hint} · {c.repetitions} correct in a row</div>
              <div class="mc-actions">
                <button type="button" class="btn" title="Start learning this card again" onclick={() => forget(c)}>Forgot</button>
                <button type="button" class="btn danger" onclick={() => remove(c)}>Delete</button>
              </div>
            </form>
          {/if}
        </div>
      {:else}
        <div class="manage-loading">{cards.length ? 'No matching cards' : 'This deck is empty'}</div>
      {/each}
      {#if shown < filtered.length}{#key shown}<div class="manage-loading" use:more>Loading…</div>{/key}{/if}
    </div>
  {/if}
</div>

<style>
.manage-inner { background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:12px; overflow:hidden; }
.manage-search-row { display:flex; align-items:center; gap:8px; padding:10px; border-bottom:1px solid var(--ctp-surface0); }
.manage-count { font-size:14px; color:var(--ctp-subtext0); min-width:24px; text-align:right; }
.manage-loading { padding:20px; text-align:center; font-size:14px; color:var(--ctp-subtext0); }
.search-input, .mc-detail input, .mc-detail textarea { width:100%; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:7px; color:var(--ctp-text); padding:9px 11px; font-size:15px; font-family:inherit; }
.mc-detail .jp { font-family:var(--font-jp); }
.mc-detail textarea { resize:vertical; line-height:1.5; }
.search-input { flex:1; min-width:0; }
.search-input:focus, .mc-detail :is(input, textarea):focus { border-color:var(--ctp-mauve); outline:none; }
.mc-item { border-bottom:1px solid var(--ctp-surface0); }
.mc-item-open { background:var(--ctp-base); }
.mc-row { width:100%; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 12px; background:none; border:none; cursor:pointer; text-align:left; color:var(--ctp-text); }
.mc-row:hover { background:var(--ctp-surface0); }
.mc-main { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 8px; min-width:0; }
.mc-word { font-size:19px; }
.mc-reading { font-size:15px; color:var(--ctp-blue); }
.mc-gloss { font-size:14px; color:var(--ctp-subtext0); overflow-wrap:anywhere; }
.mc-badge { font-size:13px; color:var(--ctp-subtext0); white-space:nowrap; }
.mc-badge.hot { color:var(--ctp-red); }
.mc-detail { display:flex; flex-direction:column; gap:9px; padding:8px 12px 14px; }
.mc-detail label { display:flex; flex-direction:column; gap:4px; font-size:14px; color:var(--ctp-subtext0); }
.mc-detail small { color:var(--ctp-subtext0); }
.mc-srs { font-size:13px; color:var(--ctp-subtext0); }
.mc-actions { display:flex; gap:8px; }
.mc-note { display:flex; align-items:center; justify-content:space-between; padding:8px 12px; font-size:14px; color:var(--ctp-subtext1); }
.mc-err { padding:8px 12px; font-size:14px; color:var(--ctp-red); }
@media (max-width: 768px) {
  .search-input, .mc-detail input, .mc-detail textarea { font-size:16px; padding:10px; }
  .mc-row { padding:14px 12px; }
  .btn { padding:12px; }
}
</style>
