<script lang="ts">
  import '../app.css';
  import { setContext } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { api } from '$lib/api';
  import { formatDays } from '$lib/srs';
  let { children } = $props();

  let activeDeckId = $state('');
  let refreshToken = $state(0);
  let sidebarView: 'study' | 'dict' | 'manage' = $state('study');

  let deletedCard = $state('');
  let settings: any = $state({ new_per_day: 15, show_reading: false });

  setContext('app', {
    get deckId() { return activeDeckId; },
    get refresh() { return refreshToken; },
    setDeck(id: string) { activeDeckId = id; },
    bump() { refreshToken++; },
    get stats() { return stats; },
    get decks() { return decks; },
    get deck() { return activeDeck(); },
    loadDecks,
    loadStats,
    get deletedCard() { return deletedCard; },
    get settings() { return settings; },
    async saveSettings(changes: object) { settings = await api('/api/settings', 'PATCH', changes); }
  });

  const LINKS = [['/', 'Cards'], ['/settings', 'Settings']];
  const LANGS = ['Japanese','Chinese','Korean','French','Spanish','Russian','English'];
  const LANG_FLAGS: Record<string,string> = {
    Japanese:'JP', Chinese:'ZH', Korean:'KO', French:'FR',
    Spanish:'ES', Russian:'RU', English:'EN'
  };
  const LANG_COLORS: Record<string,string> = {
    Japanese:'rgba(203,166,247,.18)', Chinese:'rgba(137,180,250,.18)',
    Korean:'rgba(166,227,161,.18)', French:'rgba(249,226,175,.18)',
    Spanish:'rgba(250,179,135,.18)', Russian:'rgba(243,139,168,.18)',
    English:'rgba(148,226,213,.18)'
  };

  let decks: any[] = $state([]);
  let stats: any = $state({ total: 0, due: 0, learned: 0, reviewedToday: 0, newWaiting: 0, studied: 0 });
  let showImport = $state(false);
  let importText = $state('');
  let importProg: any = $state(null);
  let importing = $state(false);
  let importLog: { word: string; status: string }[] = $state([]);

  // Deck management
  let showDeckForm = $state(false);
  let editingDeck: any = $state(null);   // deck being edited
  let newDeckName = $state('');
  let newDeckLang = $state('Japanese');
  let savingDeck = $state(false);

  let dictEditMode: Record<string, boolean> = $state({});  // word → editing
  let dictEdits: Record<string, { meaning: string; translation: string }> = $state({});

  // Edits stay on the result until it is saved to a deck
  function applyDictEdit(word: string) {
    const edits = dictEdits[word];
    if (dictSingleResult?.word === word && edits) dictSingleResult = { ...dictSingleResult, ...edits, _edits: edits };
    dictEditMode = { ...dictEditMode, [word]: false };
    addedWords = new Set([...addedWords].filter(w => w !== word));
  }
  let dictQuery = $state('');
  let dictResults: any[] = $state([]);
  let dictSingleResult: any = $state(null);
  let dictLoading = $state(false);
  let dictError: any = $state(null);
  let dictMatches: any = $state(null); // English search results
  let addingWord: Record<string, boolean> = $state({});
  let addedWords: Set<string> = $state(new Set());
  // Manage
  let allCards: any[] = $state([]);
  let manageLoading = $state(false);
  let manageSearch = $state('');
  let expandedCard: string | null = $state(null);
  let cardEdits: Record<string, { meaning: string; translation: string }> = $state({});
  let savingCard: string | null = $state(null);

  // Dictionary add-ons
  let packs: any[] = $state([]);
  let showPacks = $state(false);
  let packProgress = $state('');
  let packBusy: string | null = $state(null);
  let packError = $state('');

  async function loadPacks() {
    packs = await fetch('/api/dictionaries').then(r => r.json());
  }
  function hasPack(lang: string) {
    return !packs.length || packs.some(p => p.language === lang && p.installed);
  }
  function openPacks() { sidebarView = 'dict'; showPacks = true; }

  async function* sse(res: Response) {
    const reader = res.body!.getReader(); const dec = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const events = buf.split('\n\n');
      buf = events.pop()!;
      for (const e of events) yield JSON.parse(e.slice(6));
    }
  }

  async function installPack(id: string) {
    packBusy = id; packError = ''; packProgress = 'Starting…';
    try {
      const res = await fetch('/api/dictionaries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
      });
      for await (const d of sse(res)) {
        if (d.status === 'error') packError = d.error;
        else if (d.phase === 'download') {
          const mb = (n: number) => (n / 1e6).toFixed(0);
          packProgress = `Downloading ${mb(d.done)}${d.total ? ' / ' + mb(d.total) : ''} MB`;
        } else if (d.phase === 'import') packProgress = `Adding words: ${d.done.toLocaleString()}`;
      }
    } catch (e: any) { packError = e.message; }
    packBusy = null; dictError = null;
    await loadPacks();
  }
  async function uninstallPack(p: any) {
    if (!confirm(`Remove the ${p.language} dictionary? Your cards are kept.`)) return;
    packBusy = p.id; packError = ''; packProgress = 'Removing…';
    const r = await fetch(`/api/dictionaries?id=${p.id}`, { method: 'DELETE' });
    if (!r.ok) packError = (await r.json()).error;
    packBusy = null;
    await loadPacks();
  }

  async function loadDecks() {
    const r = await fetch('/api/decks');
    decks = await r.json();
    if (!decks.some(d => d.id === activeDeckId)) activeDeckId = decks[0]?.id ?? '';
    await loadStats();
  }
  async function saveCardEdit(id: string) {
    const edits = cardEdits[id];
    if (!edits) return;
    savingCard = id;
    try {
      const r = await fetch(`/api/cards/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits)
      });
      if (r.ok) {
        allCards = allCards.map(c => c.id === id ? { ...c, ...edits } : c);
        const { [id]: _, ...rest } = cardEdits;
        cardEdits = rest;
        refreshToken++;
      }
    } finally { savingCard = null; }
  }
  function editCard(c: any, change: Partial<{ meaning: string; translation: string }>) {
    cardEdits = { ...cardEdits, [c.id]: { ...(cardEdits[c.id] ?? { meaning: c.meaning ?? '', translation: c.translation ?? '' }), ...change } };
  }

  async function loadStats() {
    const id = activeDeckId;
    if (!id) return;
    const fresh = await api(`/api/stats?deck_id=${id}`).catch(() => null);
    if (fresh && id === activeDeckId) stats = fresh;
  }
  async function loadAllCards() {
    if (!activeDeckId) return;
    manageLoading = true;
    allCards = await fetch(`/api/cards?deck_id=${activeDeckId}`).then(r => r.json());
    manageLoading = false;
  }
  async function deleteCard(id: string) {
    await fetch(`/api/cards?id=${id}`, { method: 'DELETE' });
    allCards = allCards.filter(c => c.id !== id);
    deletedCard = id;
    loadStats(); refreshToken++;
  }
  async function markForgotten(id: string) {
    await fetch(`/api/cards/${id}?action=mark-forgotten`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    await loadAllCards(); loadStats(); refreshToken++;
  }

  // Deck CRUD
  async function saveDeck() {
    if (!newDeckName.trim()) return;
    savingDeck = true;
    if (editingDeck) {
      await fetch('/api/decks', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingDeck.id, name: newDeckName, language: newDeckLang }) });
    } else {
      await fetch('/api/decks', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newDeckName, language: newDeckLang }) });
    }
    savingDeck = false; showDeckForm = false; editingDeck = null;
    newDeckName = ''; newDeckLang = 'Japanese';
    await loadDecks();
  }
  async function deleteDeck(id: string) {
    if (!confirm('Move this deck to the trash? You can restore it in Settings.')) return;
    await fetch(`/api/decks?id=${id}`, { method: 'DELETE' });
    if (activeDeckId === id) activeDeckId = '';
    await loadDecks();
    refreshToken++;
  }
  function startEdit(deck: any) {
    editingDeck = deck; newDeckName = deck.name; newDeckLang = deck.language;
    showDeckForm = true;
  }
  function cancelDeckForm() {
    showDeckForm = false; editingDeck = null; newDeckName = ''; newDeckLang = 'Japanese';
  }

  let notFound: { word: string; suggestions: string[] }[] = $state([]);
  let importErrors: string[] = $state([]);
  let importConfirmed: Set<string> = $state(new Set()); // words to add without a dictionary entry

  // Import
  async function doImport() {
    if (!importText.trim() || !activeDeckId) return;
    importing = true; importLog = []; notFound = []; importErrors = [];
    importProg = { processed: 0, total: 0, word: '' };
    const failed: string[] = [];
    try {
      const res = await fetch('/api/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words: importText, deck_id: activeDeckId, confirmed: [...importConfirmed] })
      });
      for await (const d of sse(res)) {
        if (d.status === 'complete') {
          // Words that couldn't be added stay in the box to fix and retry
          importText = failed.join('\n');
          if (!failed.length) showImport = false;
          importConfirmed = new Set();
          continue;
        }
        if (d.status === 'not_found') {
          failed.push(d.word);
          notFound = [...notFound, { word: d.word, suggestions: d.suggestions }];
        } else if (d.status === 'error') {
          failed.push(d.word);
          if (!importErrors.includes(d.error)) importErrors = [...importErrors, d.error];
        }
        importLog = [...importLog.slice(-20), { word: d.word, status: d.status }];
        importProg = d;
      }
    } catch (e: any) { importErrors = [e.message]; }
    importing = false; importProg = null;
    loadStats(); refreshToken++;
  }

  // Article import: find the new words in a text, then add the ticked ones
  let importMode: 'words' | 'article' = $state('words');
  let articleText = $state('');
  let articleFound = $state<{ words: any[]; owned: number } | null>(null);
  let articlePicked: Set<number> = $state(new Set());
  let articleHideEasy = $state(true);
  let articleShowKnown = $state(false);
  let articleBusy = $state(false);
  let articleMsg = $state('');
  const canGradeWords = $derived(activeDeck()?.language === 'Japanese'); // only Japanese data has difficulty levels
  const articleKnown = $derived((articleFound?.words ?? []).filter(w => w.known));
  const articleVisible = $derived((articleFound?.words ?? []).filter(w => !w.known && !(canGradeWords && articleHideEasy && w.difficulty_hint === 'beginner')));
  const articleChosen = $derived(articleVisible.filter(w => articlePicked.has(w.entry_id)));

  async function articleRequest(method: string, body: object) {
    articleBusy = true; articleMsg = '';
    try {
      const r = await fetch('/api/article', {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, deck_id: activeDeckId })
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
    loadStats(); refreshToken++;
  }
  async function setKnown(words: any[], known: boolean) {
    articleMsg = '';
    const names = new Set(words.map(w => w.word));
    const r = await fetch('/api/known', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words: [...names], deck_id: activeDeckId, known })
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
  $effect(() => { activeDeckId; articleFound = null; articleMsg = ''; });

  function useSuggestion(original: string, replacement: string) {
    importText = importText.split(/\s+/).map(w => w === original ? replacement : w).join('\n');
    notFound = notFound.filter(w => w.word !== original);
  }
  function addAnyway(word: string) {
    importConfirmed = new Set([...importConfirmed, word]);
    notFound = notFound.filter(w => w.word !== word);
  }

  // Dictionary — a word, several separated by spaces, or English.
  // `entry` opens one specific entry when several share a spelling.
  async function dictLookup(overrideWord?: string, entry?: number) {
    const q = (overrideWord ?? dictQuery).trim();
    if (!q) return;
    dictLoading = true;
    if (!entry) dictMatches = null;
    dictResults = []; dictSingleResult = null; dictError = null; dictEditMode = {};
    addedWords = new Set();
    try {
      const lang = activeDeck()?.language ?? 'Japanese';
      const data = await fetch(`/api/dictionary?word=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}${entry ? `&entry=${entry}` : ''}`).then(r => r.json());
      if (Array.isArray(data)) dictResults = data;
      else if (data.matches) dictMatches = data;
      else if (data.error) dictError = data;
      else dictSingleResult = data;
    } catch { dictError = { error: 'Lookup failed' }; }
    finally { dictLoading = false; }
  }

  async function saveWordToDeck(word: string, data: any) {
    if (!activeDeckId || addedWords.has(word)) return;
    addingWord = { ...addingWord, [word]: true };
    try {
      const r = await fetch('/api/dictionary', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, deck_id: activeDeckId, edits: data._edits, entry: data.entry_id })
      });
      if (r.ok) { loadStats(); refreshToken++; addedWords = new Set([...addedWords, word]); }
      else dictError = await r.json();
    } finally { addingWord = { ...addingWord, [word]: false }; }
  }

  let menuOpen = $state(false); // only matters on phones
  afterNavigate(() => { menuOpen = false; });

  $effect(() => { if (page.url.pathname === '/login') return; loadDecks(); loadPacks(); api('/api/settings').then(s => settings = s).catch(() => {}); });
  $effect(() => { const _ = activeDeckId; loadStats(); if (sidebarView === 'manage') loadAllCards(); });
  $effect(() => { if (sidebarView === 'manage') loadAllCards(); });

  let filteredCards = $derived(manageSearch
    ? allCards.filter(c => c.word.includes(manageSearch) || c.translation?.toLowerCase().includes(manageSearch.toLowerCase()))
    : allCards);

  function intervalLabel(c: any) {
    if (c.last_quality < 0) return 'new';
    const days = Math.ceil((c.due_date - Date.now() / 1000) / 86400);
    return days <= 0 || c.learning ? 'due' : formatDays(days);
  }
  function freqColor(f: string) { return f==='common'?'var(--ctp-green)':f==='rare'?'var(--ctp-red)':'var(--ctp-yellow)'; }
  function diffColor(d: string) { return d==='beginner'?'var(--ctp-green)':d==='advanced'?'var(--ctp-red)':'var(--ctp-peach)'; }
  function activeDeck() { return decks.find(d => d.id === activeDeckId); }
</script>

{#if page.url.pathname === '/login'}
  {@render children()}
{:else}
<div class="shell">
  <div class="phone-bar">
    <button class="menu-btn" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onclick={() => menuOpen = !menuOpen}>{menuOpen ? '✕' : '☰'}</button>
    <span class="phone-title">{activeDeck()?.name ?? 'Kotoba'}</span>
  </div>
  <aside class="sidebar" class:open={menuOpen}>
    <div class="brand">
      <span class="brand-kanji jp">言葉</span>
      <div>
        <div class="brand-name">kotoba</div>
        <div class="brand-sub">language cards</div>
      </div>
    </div>

    <nav class="nav-tabs">
      <button class:active={sidebarView==='study'} onclick={() => { sidebarView='study'; if (page.url.pathname !== '/') goto('/'); }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
        Study
      </button>
      <button class:active={sidebarView==='dict'} onclick={() => sidebarView='dict'}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        辞書
      </button>
      <button class:active={sidebarView==='manage'} onclick={() => { sidebarView='manage'; loadAllCards(); }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        Manage
      </button>
    </nav>

    <!-- ── STUDY TAB ── -->
    {#if sidebarView === 'study'}
      <div class="stats-grid">
        <div class="stat-box"><span class="stat-n" style="color:var(--ctp-red)">{stats.due}</span><span class="stat-l">due</span></div>
        <div class="stat-box"><span class="stat-n">{stats.total}</span><span class="stat-l">total</span></div>
        <div class="stat-box"><span class="stat-n" style="color:var(--ctp-green)">{stats.learned}</span><span class="stat-l">learned</span></div>
      </div>

      <div class="section-hdr-row">
        <span class="section-hdr">Decks</span>
        <button class="icon-btn" onclick={() => { showDeckForm=true; editingDeck=null; newDeckName=''; newDeckLang='Japanese'; }} title="New deck">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>

      <div class="deck-list">
        {#each decks as d}
          <div class="deck-row" class:active={activeDeckId===d.id}>
            <button class="deck-item-btn" onclick={() => { activeDeckId=d.id; refreshToken++; menuOpen = false; if (page.url.pathname !== '/') goto('/'); }}>
              <span class="deck-dot"></span>
              <span class="deck-name">{d.name}</span>
              <span class="deck-lang-badge" style="background:{LANG_COLORS[d.language]??'rgba(255,255,255,.08)'}">
                {LANG_FLAGS[d.language] ?? d.language.slice(0,2).toUpperCase()}
              </span>
            </button>
            <div class="deck-actions">
              <button class="icon-btn-sm" onclick={() => startEdit(d)} title="Edit">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="icon-btn-sm danger" onclick={() => deleteDeck(d.id)} title="Delete deck">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </button>
            </div>
          </div>
        {/each}
      </div>

      <!-- Deck form -->
      {#if showDeckForm}
        <div class="deck-form">
          <input class="deck-form-input" bind:value={newDeckName} placeholder="Deck name" />
          <div class="lang-select-grid">
            {#each LANGS as lg}
              <button class="lang-sel-btn" class:on={newDeckLang===lg}
                style={newDeckLang===lg ? `background:${LANG_COLORS[lg]};border-color:currentColor` : ''}
                onclick={() => newDeckLang=lg}>
                {LANG_FLAGS[lg]}
              </button>
            {/each}
          </div>
          <div class="deck-form-note">
            {newDeckLang === 'Japanese' ? 'Kanji → Japanese (default). Overrides auto-detect for this deck.' :
             newDeckLang === 'Chinese'  ? 'Kanji → Chinese. French accents stay French.' :
             newDeckLang === 'French'   ? 'French accents (è,ê,î,œ) detected first. Ambiguous → French.' :
             newDeckLang === 'Spanish'  ? 'Spanish signals (ñ,¿) detected first. Ambiguous accents → French.' :
             `All words treated as ${newDeckLang}.`}
          </div>
          <div class="deck-form-btns">
            <button class="btn-primary" onclick={saveDeck} disabled={!newDeckName.trim()||savingDeck}>
              {savingDeck ? 'Saving…' : editingDeck ? 'Save changes' : 'Create deck'}
            </button>
            <button class="btn-ghost" onclick={cancelDeckForm}>Cancel</button>
          </div>
        </div>
      {/if}

      <div class="lang-priority-note">
        <strong>Lang priority:</strong> JP kana > kanji (JP) > KO > RU > FR accents > ES signals > FR fallback > EN
      </div>

      <button class="import-toggle" onclick={() => showImport=!showImport}>
        {#if showImport}
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          Cancel
        {:else}
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          Import words
        {/if}
      </button>

      {#if showImport}
        <div class="import-panel">
          <div class="spell-chips">
            <button class="spell-chip" class:ignore={importMode !== 'words'} onclick={() => importMode = 'words'}>Word list</button>
            <button class="spell-chip" class:ignore={importMode !== 'article'} onclick={() => importMode = 'article'}>Article</button>
          </div>
          {#if importMode === 'article'}
            {#if !articleFound}
              <textarea bind:value={articleText} placeholder="Paste an article, lyrics, a chat…" rows="8"></textarea>
              {#if activeDeck() && !hasPack(activeDeck().language)}
                <button class="spell-chip" onclick={openPacks}>Install the {activeDeck().language} dictionary first →</button>
              {/if}
              <button class="btn-primary" onclick={findArticleWords} disabled={!articleText.trim() || articleBusy}>
                {articleBusy ? 'Reading…' : 'Find new words'}
              </button>
            {:else}
              <div class="import-meta">{articleFound.words.length - articleKnown.length} new · {articleFound.owned} already in this deck</div>
              {#if canGradeWords}
                <label class="article-opt"><input type="checkbox" bind:checked={articleHideEasy} /> Hide easy words</label>
              {/if}
              <div class="spell-chips">
                <button class="spell-chip" onclick={() => articlePicked = new Set(articleVisible.map(w => w.entry_id))}>Tick all</button>
                <button class="spell-chip" onclick={() => articlePicked = new Set()}>Untick all</button>
                <button class="spell-chip ignore" onclick={() => { articleFound = null; articleMsg = ''; }}>← Edit text</button>
              </div>
              <div class="article-words">
                {#each articleVisible as w (w.entry_id)}
                  <div class="match article-row">
                  <label title={w.sentence}>
                    <input type="checkbox" checked={articlePicked.has(w.entry_id)} onchange={() => togglePick(w.entry_id)} />
                    <span class="match-word jp">{w.word}</span>
                    {#if w.reading && w.reading !== w.word}<span class="jp">{w.reading}</span>{/if}
                    {#if w.count > 1}<span class="match-common">×{w.count}</span>{/if}
                    <div>{w.translation}</div>
                  </label>
                  <button class="known-btn" title="Hide this word from now on" onclick={() => setKnown([w], true)}>I know this</button>
                  </div>
                {:else}
                  <div class="import-meta">No new words to show</div>
                {/each}
              </div>
              <button class="btn-primary" onclick={addArticleWords} disabled={!articleChosen.length || articleBusy}>
                {articleBusy ? 'Adding…' : `Add ${articleChosen.length} card${articleChosen.length === 1 ? '' : 's'}`}
              </button>
              {#if articleChosen.length > 1}
                <button class="spell-chip" disabled={articleBusy} onclick={() => setKnown(articleChosen, true)}>I know these {articleChosen.length}</button>
              {/if}
              {#if articleKnown.length}
                <button class="spell-chip ignore" onclick={() => articleShowKnown = !articleShowKnown}>
                  {articleShowKnown ? '▾' : '▸'} {articleKnown.length} known word{articleKnown.length === 1 ? '' : 's'} hidden
                </button>
                {#if articleShowKnown}
                  <div class="spell-chips">
                    {#each articleKnown as w (w.entry_id)}
                      <button class="spell-chip jp" title="Click to stop hiding this word" onclick={() => setKnown([w], false)}>{w.word} ✕</button>
                    {/each}
                  </div>
                {/if}
              {/if}
            {/if}
            {#if articleMsg}<div class="import-meta" role="status">{articleMsg}</div>{/if}
          {:else}
          <textarea bind:value={importText}
            placeholder="不審者　極寒　爽やか&#10;Words split by spaces, newlines, or 全角spaces" rows="5"></textarea>
          <div class="import-meta">Deck lang: <strong>{activeDeck()?.language ?? '?'}</strong> · dupe-safe · difficulty SRS</div>
          {#if activeDeck() && !hasPack(activeDeck().language)}
            <button class="spell-chip" onclick={openPacks}>Install the {activeDeck().language} dictionary first →</button>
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
            <button class="btn-primary" onclick={doImport} disabled={!importText.trim()}>Create flashcards</button>
          {/if}
          {#if importLog.length}
            <div class="import-log">
              {#each importLog.slice().reverse() as l}
                <div class="log-line"
                  class:log-skip={l.status==='skipped'}
                  class:log-err={l.status==='error'}
                  class:log-spell={l.status==='not_found'}>
                  {l.status==='done'?'✓':l.status==='skipped'?'⟳':l.status==='not_found'?'?':'✗'} {l.word}
                </div>
              {/each}
            </div>
          {/if}
          {#each importErrors as err}<div class="card-err">{err}</div>{/each}
          {#if notFound.length && !importing}
            <div class="spell-warnings">
              {#each notFound as nf}
                <div class="spell-warn-item">
                  <div class="spell-warn-word jp">「{nf.word}」 isn't in the dictionary</div>
                  <div class="spell-chips">
                    {#each nf.suggestions as s}
                      <button class="spell-chip" onclick={() => useSuggestion(nf.word, s)}>{s}</button>
                    {/each}
                    <button class="spell-chip ignore" onclick={() => addAnyway(nf.word)}>Add blank card</button>
                  </div>
                </div>
              {/each}
              <div class="import-meta">Pick a fix for each word, then create the cards again.</div>
            </div>
          {/if}
          {/if}
        </div>
      {/if}

    <!-- ── DICT TAB ── -->
    {:else if sidebarView === 'dict'}
      <div class="dict-panel">
        <div class="search-wrap" class:loading={dictLoading}>
          <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input class="search-input jp" bind:value={dictQuery}
            placeholder="Search… 不審者  or  suspicious"
            onkeydown={e => e.key==='Enter' && dictLookup()} />
          {#if dictLoading}
            <div class="search-spinner"></div>
          {:else}
            <button class="search-btn jp" onclick={() => dictLookup()}>検</button>
          {/if}
        </div>
        <div class="dict-hint">Search in the deck's language or in English</div>

        {#if dictError}
          <div class="spell-box">
            <div class="spell-label">{dictError.error}</div>
            <div class="spell-chips">
              {#if dictError.code === 'no_dictionary'}
                <button class="spell-chip" onclick={openPacks}>Install it below ↓</button>
              {/if}
              {#each dictError.suggestions ?? [] as s}
                <button class="spell-chip" onclick={() => { dictQuery = s; dictLookup(s); }}>{s}</button>
              {/each}
            </div>
          </div>
        {/if}

        <!-- Single result loading skeleton (same style as multi) -->
        {#if dictLoading && dictResults.length === 0}
          <div class="dict-card card-loading">
            <div class="card-shimmer">
              <div class="shimmer-word"></div>
              <div class="shimmer-line"></div>
              <div class="shimmer-line short"></div>
              <div class="loading-word-label jp">{dictQuery}</div>
            </div>
          </div>
        {/if}

        <!-- Single result -->
        {#if dictSingleResult && !dictLoading}
          {@const word = dictSingleResult.word}
          {@const editing = dictEditMode[word]}
          {@const edits = dictEdits[word]}
          <div class="dict-card">
            <div class="dict-word-row">
              <span class="dict-word jp">{word}</span>
              {#if dictSingleResult.word_class}<span class="pos-badge">{dictSingleResult.word_class}</span>{/if}
              <button class="dict-edit-btn" class:active={editing}
                onclick={() => {
                  if (!editing) {
                    dictEdits = { ...dictEdits, [word]: { meaning: dictSingleResult.meaning, translation: dictSingleResult.translation } };
                  }
                  dictEditMode = { ...dictEditMode, [word]: !editing };
                }}>
                {editing ? '✕' : '✎'}
              </button>
            </div>
            {#if dictSingleResult.reading}<div class="dict-reading jp">{dictSingleResult.reading}</div>{/if}

            {#if editing}
              <textarea class="dict-edit-field jp" rows="3"
                value={edits?.meaning ?? dictSingleResult.meaning}
                oninput={(e) => { dictEdits = { ...dictEdits, [word]: { ...dictEdits[word], meaning: (e.target as HTMLTextAreaElement).value } }; }}></textarea>
              <input class="dict-edit-eng" type="text"
                value={edits?.translation ?? dictSingleResult.translation}
                oninput={(e) => { dictEdits = { ...dictEdits, [word]: { ...dictEdits[word], translation: (e.target as HTMLInputElement).value } }; }}
                placeholder="English translation" />
              <div class="dict-edit-actions">
                <button class="dict-action-btn apply" onclick={() => applyDictEdit(word)}>✓ Apply</button>
              </div>
            {:else}
              <div class="dict-meaning">{dictSingleResult.meaning}</div>
              {#if !dictSingleResult.meaning.includes(dictSingleResult.translation)}<div class="dict-eng">🌐 {dictSingleResult.translation}</div>{/if}
              {#if dictSingleResult.examples?.length}
                <div class="dict-examples">
                  {#each dictSingleResult.examples.slice(0,2) as ex}
                    <div class="dict-ex jp">— {ex}</div>
                  {/each}
                </div>
              {/if}
              {#if dictSingleResult.words?.length}
                <div class="dict-words">
                  {#each dictSingleResult.words as w}
                    <button class="dict-word-chip jp"
                      onclick={() => { dictQuery = w; dictLookup(w); }}>
                      {w}
                    </button>
                  {/each}
                </div>
              {/if}
              {#if dictSingleResult.others?.length}
                <div class="dict-others">
                  <div class="mc-flabel">Same spelling</div>
                  {#each dictSingleResult.others as o}
                    <button class="match" onclick={() => dictLookup(word, o.entry_id)}>
                      <span class="jp">{o.word}{o.reading && o.reading !== o.word ? `（${o.reading}）` : ''}</span> {o.translation}
                    </button>
                  {/each}
                </div>
              {/if}
              <button class="btn-save-deck" onclick={() => saveWordToDeck(word, dictSingleResult)}
                disabled={addingWord[word]||!activeDeckId||addedWords.has(word)}>
                {addedWords.has(word) ? '✓ Added' : addingWord[word] ? 'Adding…' : '＋ Save to deck'}
              </button>
            {/if}
          </div>
        {/if}

        <!-- English search results -->
        {#if dictMatches}
          <div class="matches">
            <div class="mc-flabel">“{dictMatches.query}” in {dictMatches.language}</div>
            {#each dictMatches.matches as m (m.entry_id)}
              <button class="match" onclick={() => dictLookup(m.word, m.entry_id)}>
                <span class="match-word jp">{m.word}</span>
                {#if m.reading && m.reading !== m.word}<span class="jp">{m.reading}</span>{/if}
                {#if m.common}<span class="match-common">common</span>{/if}
                <div>{m.translation}</div>
              </button>
            {/each}
          </div>
        {/if}

        <!-- Multi results -->
        {#if dictResults.length > 0}
          <div class="multi-results">
            {#each dictResults as r}
              <div class="dict-card">
                {#if r.error}
                  <div class="card-err">✗ {r.word}: {r.error}</div>
                {:else}
                  <div class="dict-word-row">
                    <span class="dict-word jp">{r.word}</span>
                    {#if r.word_class}<span class="pos-badge">{r.word_class}</span>{/if}
                  </div>
                  {#if r.reading}<div class="dict-reading jp">{r.reading}</div>{/if}
                  <div class="dict-meaning">{r.meaning}</div>
                  {#if r.examples?.length}
                    <div class="dict-examples">
                      {#each r.examples.slice(0,1) as ex}<div class="dict-ex jp">— {ex}</div>{/each}
                    </div>
                  {/if}
                  <button class="btn-save-deck sm" onclick={() => saveWordToDeck(r.word, r)}
                    disabled={addingWord[r.word]||!activeDeckId||addedWords.has(r.word)}>
                    {addedWords.has(r.word) ? '✓ Added' : addingWord[r.word] ? '…' : '＋ Save'}
                  </button>
                {/if}
              </div>
            {/each}
          </div>
        {/if}

        <button class="import-toggle" onclick={() => showPacks = !showPacks}>
          {showPacks ? '▾' : '▸'} Dictionaries ({packs.filter(p => p.installed).length} installed)
        </button>
        {#if showPacks}
          <div class="packs">
            {#each packs as p (p.id)}
              <div class="pack">
                <div class="pack-main">
                  <div class="pack-name">{p.language} <span>{p.name}</span></div>
                  <div class="pack-info">
                    {packBusy === p.id ? packProgress : p.installing ? 'Installing…' : p.installed ? `✓ ${p.entries.toLocaleString()} entries` : `${p.downloadMB} MB download`}
                  </div>
                  <div class="pack-credit">{p.credit}</div>
                </div>
                {#if p.installed}
                  <button class="spell-chip" disabled={!!packBusy} title="Download the latest version" onclick={() => installPack(p.id)}>Update</button>
                  <button class="spell-chip ignore" disabled={!!packBusy} onclick={() => uninstallPack(p)}>Remove</button>
                {:else}
                  <button class="spell-chip" disabled={!!packBusy || p.installing} onclick={() => installPack(p.id)}>Install</button>
                {/if}
              </div>
            {/each}
            {#if packError}<div class="card-err">{packError}</div>{/if}
          </div>
        {/if}
      </div>

    <!-- ── MANAGE TAB — inside sidebar ── -->
    {:else}
      <div class="manage-inner">
        <div class="manage-search-row">
          <div class="search-wrap" style="flex:1">
            <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input class="search-input" bind:value={manageSearch} placeholder="Filter words…" />
          </div>
          <span class="manage-count">{filteredCards.length}</span>
        </div>
        {#if manageLoading}
          <div class="manage-loading"><div class="search-spinner" style="margin:0 auto"></div></div>
        {:else}
          <div class="mc-list">
            {#each filteredCards as c (c.id)}
              {@const isExpanded = expandedCard === c.id}
              <div class="mc-item" class:mc-item-open={isExpanded}>
                <div class="mc-row" onclick={() => expandedCard = isExpanded ? null : c.id}>
                  <div class="mc-main">
                    <span class="mc-word jp">{c.word}</span>
                    {#if c.reading}<span class="mc-reading jp">{c.reading}</span>{/if}
                  </div>
                  <div class="mc-badges">
                    <span class="freq-dot" style="background:{freqColor(c.frequency_hint??'sometimes')}" title={c.frequency_hint}></span>
                    <span class="mc-badge" style={intervalLabel(c)==='due'||intervalLabel(c)==='new'?'color:var(--ctp-red)':''}>{intervalLabel(c)}</span>
                    <svg class="expand-chevron" class:rotated={isExpanded} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
                  </div>
                </div>
                {#if isExpanded}
                  <div class="mc-detail">
                    <div class="mc-fields">
                      <div class="mc-field">
                        <div class="mc-flabel">意味</div>
                        <div class="mc-fval jp">{c.meaning}</div>
                      </div>
                      {#if c.translation}
                        <div class="mc-field">
                          <div class="mc-flabel">EN</div>
                          <div class="mc-fval">{c.translation}</div>
                        </div>
                      {/if}
                      {#if (Array.isArray(c.examples) ? c.examples : JSON.parse(c.examples||'[]')).length}
                        <div class="mc-field">
                          <div class="mc-flabel">例文</div>
                          <div class="mc-fval">
                            {#each (Array.isArray(c.examples) ? c.examples : JSON.parse(c.examples||'[]')).slice(0,2) as ex}
                              <div class="jp mc-ex">— {ex}</div>
                            {/each}
                          </div>
                        </div>
                      {/if}
                      <div class="mc-field">
                        <div class="mc-flabel">SRS</div>
                        <div class="mc-fval mc-srs">{c.word_class} · {c.difficulty_hint} · ×{c.repetitions}</div>
                      </div>
                    </div>
                    <div class="mc-actions-row">
                      <button class="mc-act-btn forgotten" onclick={() => markForgotten(c.id)}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0"/><path d="M12 8v4M12 16h.01"/></svg>
                        Forgot
                      </button>
                      <button class="mc-act-btn delete" onclick={() => deleteCard(c.id)}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                        Delete
                      </button>
                    </div>
                    <div class="mc-rewrite">
                      <textarea class="mc-prompt" placeholder="Meaning" rows="3"
                        value={cardEdits[c.id]?.meaning ?? c.meaning ?? ''}
                        oninput={(e) => editCard(c, { meaning: e.currentTarget.value })}></textarea>
                      <input class="dict-edit-eng" type="text" placeholder="English translation"
                        value={cardEdits[c.id]?.translation ?? c.translation ?? ''}
                        oninput={(e) => editCard(c, { translation: e.currentTarget.value })} />
                      <button class="mc-rewrite-btn" disabled={!cardEdits[c.id] || savingCard === c.id}
                        onclick={() => saveCardEdit(c.id)}>
                        {savingCard === c.id ? 'Saving…' : 'Save changes'}
                      </button>
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
    <div class="side-links">
      {#each LINKS as [href, label]}<a {href} class:active={page.url.pathname === href}>{label}</a>{/each}
    </div>
  </aside>


  <main class="main">
    {@render children()}
  </main>
</div>
{/if}

<style>
.shell { display:flex; height:100dvh; overflow:hidden; }
.phone-bar { display:none; }

.sidebar { width:260px; min-width:260px; flex-shrink:0; background:var(--ctp-mantle); border-right:1px solid var(--ctp-surface0); display:flex; flex-direction:column; overflow-y:auto; }
.brand { display:flex; align-items:center; gap:12px; padding:16px 16px 12px; border-bottom:1px solid var(--ctp-surface0); }
.brand-kanji { font-size:30px; color:var(--ctp-mauve); line-height:1; }
.brand-name { font-size:14px; font-weight:600; color:var(--ctp-text); letter-spacing:.06em; }
.brand-sub { font-size:9px; color:var(--ctp-overlay0); letter-spacing:.1em; text-transform:uppercase; margin-top:1px; }

.nav-tabs { display:flex; border-bottom:1px solid var(--ctp-surface0); }
.nav-tabs button { flex:1; display:flex; align-items:center; justify-content:center; gap:4px; padding:9px 2px; background:none; border:none; border-bottom:2px solid transparent; color:var(--ctp-overlay0); font-size:11px; font-family:var(--font-ui); cursor:pointer; letter-spacing:.03em; transition:color .2s,background .2s; }
.nav-tabs button:hover { color:var(--ctp-subtext1); background:var(--ctp-surface0); }
.nav-tabs button.active { color:var(--ctp-mauve); border-bottom-color:var(--ctp-mauve); background:var(--ctp-base); }

.stats-grid { display:flex; padding:12px 10px; gap:5px; border-bottom:1px solid var(--ctp-surface0); }
.stat-box { flex:1; display:flex; flex-direction:column; align-items:center; gap:2px; padding:7px 2px; background:var(--ctp-base); border-radius:7px; }
.stat-n { font-size:20px; font-weight:700; color:var(--ctp-text); line-height:1; }
.stat-l { font-size:9px; color:var(--ctp-overlay0); letter-spacing:.1em; text-transform:uppercase; }

.section-hdr-row { display:flex; align-items:center; justify-content:space-between; padding:9px 14px 3px; }
.section-hdr { font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:var(--ctp-overlay0); }
.icon-btn { background:none; border:none; color:var(--ctp-overlay0); cursor:pointer; padding:3px; border-radius:4px; display:flex; align-items:center; transition:color .15s,background .15s; }
.icon-btn:hover { color:var(--ctp-mauve); background:var(--ctp-surface0); }

.deck-list { display:flex; flex-direction:column; gap:1px; padding:0 8px 4px; }
.deck-row { display:flex; align-items:center; gap:2px; border-radius:7px; transition:background .15s; }
.deck-row:hover, .deck-row.active { background:var(--ctp-surface0); }
.deck-item-btn { flex:1; display:flex; align-items:center; gap:7px; padding:7px 8px; background:none; border:none; color:var(--ctp-subtext0); font-size:12px; font-family:var(--font-ui); cursor:pointer; text-align:left; min-width:0; }
.deck-row.active .deck-item-btn { color:var(--ctp-lavender); }
.deck-dot { width:6px; height:6px; border-radius:50%; background:var(--ctp-mauve); flex-shrink:0; }
.deck-name { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.deck-lang-badge { font-size:9px; font-weight:700; padding:2px 5px; border-radius:4px; color:var(--ctp-text); flex-shrink:0; }
.deck-actions { display:none; gap:2px; padding-right:6px; }
.deck-row:hover .deck-actions { display:flex; }
.icon-btn-sm { background:none; border:none; color:var(--ctp-overlay0); cursor:pointer; padding:4px; border-radius:4px; display:flex; align-items:center; transition:color .15s; }
.icon-btn-sm:hover { color:var(--ctp-lavender); }
.icon-btn-sm.danger:hover { color:var(--ctp-red); }

/* Deck form */
.deck-form { margin:6px 10px; padding:10px; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:10px; display:flex; flex-direction:column; gap:8px; }
.deck-form-input { background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); border-radius:6px; color:var(--ctp-text); padding:7px 10px; font-size:13px; font-family:var(--font-ui); outline:none; width:100%; }
.deck-form-input:focus { border-color:var(--ctp-mauve); }
.lang-select-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:4px; }
.lang-sel-btn { padding:5px 2px; border-radius:5px; border:1px solid var(--ctp-surface1); background:var(--ctp-mantle); color:var(--ctp-subtext0); font-size:11px; font-weight:700; cursor:pointer; letter-spacing:.04em; transition:all .15s; }
.lang-sel-btn:hover { border-color:var(--ctp-mauve); color:var(--ctp-text); }
.lang-sel-btn.on { color:var(--ctp-text); }
.deck-form-note { font-size:10px; color:var(--ctp-overlay0); line-height:1.5; }
.deck-form-btns { display:flex; gap:6px; }
.btn-primary { flex:1; padding:8px; background:var(--ctp-mauve); border:none; border-radius:7px; color:var(--ctp-crust); font-size:12px; font-family:var(--font-ui); font-weight:700; cursor:pointer; transition:opacity .15s; }
.btn-primary:hover:not(:disabled) { opacity:.85; }
.btn-primary:disabled { opacity:.35; cursor:not-allowed; }
.btn-ghost { padding:8px 12px; background:none; border:1px solid var(--ctp-surface1); border-radius:7px; color:var(--ctp-subtext0); font-size:12px; font-family:var(--font-ui); cursor:pointer; transition:border-color .15s,color .15s; }
.btn-ghost:hover { border-color:var(--ctp-surface2); color:var(--ctp-text); }

.lang-priority-note { padding:6px 12px; font-size:9px; color:var(--ctp-overlay0); line-height:1.6; border-top:1px solid var(--ctp-surface0); margin-top:2px; }
.lang-priority-note strong { color:var(--ctp-subtext0); }

.import-toggle { margin:6px 10px 0; padding:7px 10px; display:flex; align-items:center; justify-content:center; gap:5px; background:none; border:1px dashed var(--ctp-surface2); border-radius:7px; color:var(--ctp-overlay0); font-size:11px; cursor:pointer; font-family:var(--font-ui); transition:border-color .2s,color .2s; }
.import-toggle:hover { border-color:var(--ctp-mauve); color:var(--ctp-mauve); }
.import-panel { padding:8px 10px; display:flex; flex-direction:column; gap:7px; }
.import-panel textarea { background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:7px; color:var(--ctp-text); font-family:var(--font-jp); font-size:13px; padding:8px; resize:vertical; outline:none; width:100%; line-height:1.7; }
.import-panel textarea:focus { border-color:var(--ctp-mauve); }
.import-meta { font-size:10px; color:var(--ctp-overlay0); }
.prog-wrap { display:flex; flex-direction:column; gap:4px; }
.prog-bar { height:3px; background:var(--ctp-surface0); border-radius:2px; overflow:hidden; }
.prog-fill { height:100%; background:var(--ctp-mauve); transition:width .3s; }
.prog-status { display:flex; justify-content:space-between; font-size:10px; color:var(--ctp-overlay0); }
.prog-word { font-size:12px; }
.import-log { display:flex; flex-direction:column; gap:1px; max-height:70px; overflow:hidden; }
.log-line { font-size:10px; color:var(--ctp-green); }
.log-skip { color:var(--ctp-yellow); }
.log-err { color:var(--ctp-red); }
.log-spell { color:var(--ctp-peach); }
.import-log { display:flex; flex-direction:column; gap:1px; max-height:100px; overflow-y:auto; font-family:var(--font-jp); }
.spell-warnings { display:flex; flex-direction:column; gap:5px; }
.spell-warn-item { background:rgba(249,226,175,.07); border:1px solid rgba(249,226,175,.2); border-radius:7px; padding:7px 8px; display:flex; flex-direction:column; gap:4px; }
.spell-warn-word { font-size:12px; color:var(--ctp-yellow); }
.spell-chips { display:flex; flex-wrap:wrap; gap:3px; }
.spell-chip { padding:3px 9px; border-radius:20px; border:1px solid var(--ctp-surface2); background:var(--ctp-surface0); color:var(--ctp-text); font-size:11px; font-family:var(--font-ui); cursor:pointer; transition:all .15s; }
.spell-chip:hover { border-color:var(--ctp-mauve); color:var(--ctp-mauve); }
.spell-chip.ignore { color:var(--ctp-overlay0); border-style:dashed; }
.spell-chip.ignore:hover { color:var(--ctp-subtext0); }

/* Dictionary */
.dict-panel { padding:10px; display:flex; flex-direction:column; gap:8px; flex:1; min-height:0; overflow-y:auto; }
.search-wrap { display:flex; align-items:center; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:9px; overflow:hidden; transition:border-color .2s; flex-shrink:0; }
.search-wrap:focus-within, .search-wrap.loading { border-color:var(--ctp-mauve); }
.search-icon { margin-left:9px; color:var(--ctp-overlay0); flex-shrink:0; }
.search-input { flex:1; padding:8px 7px; background:none; border:none; color:var(--ctp-text); font-size:13px; outline:none; font-family:var(--font-ui); min-width:0; }
.search-input.jp { font-family:var(--font-jp); }
.search-btn { padding:8px 12px; background:var(--ctp-mauve); border:none; color:var(--ctp-crust); font-size:13px; font-weight:700; cursor:pointer; font-family:var(--font-jp); transition:opacity .15s; flex-shrink:0; }
.search-btn:hover { opacity:.85; }

/* Spinner */
.search-spinner {
  width:18px; height:18px; margin-right:10px; flex-shrink:0;
  border:2px solid var(--ctp-surface1); border-top-color:var(--ctp-mauve);
  border-radius:50%; animation:spin .7s linear infinite;
}
@keyframes spin { to { transform:rotate(360deg); } }

.dict-hint { font-size:10px; color:var(--ctp-overlay0); padding:0 2px; flex-shrink:0; }
.dict-hint kbd { background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:3px; padding:0 4px; font-size:10px; font-family:var(--font-ui); }

.dict-card { background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:10px; padding:11px; display:flex; flex-direction:column; gap:5px; flex-shrink:0; }
.card-loading { opacity:.7; }

/* Shimmer skeleton */
.card-shimmer { display:flex; flex-direction:column; gap:7px; position:relative; padding-bottom:24px; }
.shimmer-word { height:24px; width:70%; border-radius:5px; background:linear-gradient(90deg,var(--ctp-surface0) 25%,var(--ctp-surface1) 50%,var(--ctp-surface0) 75%); background-size:200%; animation:shimmer 1.2s infinite; }
.shimmer-line { height:12px; width:90%; border-radius:4px; background:linear-gradient(90deg,var(--ctp-surface0) 25%,var(--ctp-surface1) 50%,var(--ctp-surface0) 75%); background-size:200%; animation:shimmer 1.2s infinite .15s; }
.shimmer-line.short { width:55%; animation-delay:.3s; }
@keyframes shimmer { to { background-position:-200% 0; } }
.loading-word-label { position:absolute; bottom:0; left:0; font-size:12px; color:var(--ctp-overlay0); }

.card-err { font-size:12px; color:var(--ctp-red); }
.multi-results { display:flex; flex-direction:column; gap:8px; }
.dict-word-row { display:flex; align-items:baseline; gap:7px; }
.dict-edit-btn {
  margin-left:auto; flex-shrink:0; padding:2px 8px;
  background:none; border:1px solid var(--ctp-surface2); border-radius:5px;
  color:var(--ctp-overlay0); font-size:12px; cursor:pointer;
  transition:color .15s, border-color .15s, background .15s;
}
.dict-edit-btn:hover { color:var(--ctp-lavender); border-color:var(--ctp-lavender); }
.dict-edit-btn.active { color:var(--ctp-red); border-color:var(--ctp-red); background:rgba(243,139,168,.08); }
.dict-edit-field {
  width:100%; background:var(--ctp-base); border:1px solid var(--ctp-mauve);
  border-radius:6px; color:var(--ctp-text); font-family:var(--font-jp); font-size:13px;
  padding:7px 9px; resize:vertical; outline:none; line-height:1.7;
}
.dict-edit-eng {
  width:100%; background:var(--ctp-base); border:1px solid var(--ctp-surface1);
  border-radius:6px; color:var(--ctp-subtext1); font-family:var(--font-ui); font-size:12px;
  padding:6px 9px; outline:none;
}
.dict-edit-eng:focus { border-color:var(--ctp-mauve); }
.dict-edit-actions { display:flex; gap:6px; }
.dict-action-btn {
  flex:1; padding:7px; border:none; border-radius:7px;
  font-size:12px; font-family:var(--font-ui); font-weight:600; cursor:pointer; transition:opacity .15s;
}
.dict-action-btn.apply { background:var(--ctp-surface1); color:var(--ctp-text); }
.dict-action-btn.apply:hover { background:var(--ctp-surface2); }
.dict-action-btn.generate { background:var(--ctp-mauve); color:var(--ctp-crust); }
.dict-action-btn.generate:hover:not(:disabled) { opacity:.85; }
.dict-action-btn:disabled { opacity:.4; cursor:not-allowed; }
.dict-word { font-size:24px; color:var(--ctp-text); }
.pos-badge { font-size:9px; padding:1px 6px; background:var(--ctp-surface0); border-radius:4px; color:var(--ctp-mauve); letter-spacing:.07em; }
.dict-reading { font-size:13px; color:var(--ctp-blue); }
.dict-meaning { font-size:12px; color:var(--ctp-subtext1); line-height:1.65; }
.dict-eng { font-size:11px; color:var(--ctp-overlay1); }
.dict-examples { border-top:1px solid var(--ctp-surface0); padding-top:5px; display:flex; flex-direction:column; gap:3px; }
.dict-words { display:flex; flex-wrap:wrap; gap:3px; padding-top:4px; }
.dict-word-chip { padding:2px 7px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface1); border-radius:5px; color:var(--ctp-subtext1); font-size:11px; cursor:pointer; transition:background .15s,color .15s,border-color .15s; }
.dict-word-chip:hover { background:var(--ctp-surface1); color:var(--ctp-blue); border-color:var(--ctp-blue); }
.dict-ex { font-size:11px; color:var(--ctp-overlay1); line-height:1.7; }

.btn-save-deck { width:100%; padding:7px; background:var(--ctp-mauve); border:none; border-radius:7px; color:var(--ctp-crust); font-size:11px; font-family:var(--font-ui); font-weight:700; cursor:pointer; transition:opacity .15s; margin-top:2px; }
.btn-save-deck.sm { padding:5px; font-size:10px; }
.btn-save-deck:hover:not(:disabled) { opacity:.85; }
.btn-save-deck:disabled { opacity:.4; cursor:not-allowed; }

/* Manage inside sidebar */
.manage-inner { display:flex; flex-direction:column; flex:1; min-height:0; overflow:hidden; }
.manage-search-row { display:flex; align-items:center; gap:8px; padding:8px 10px; border-bottom:1px solid var(--ctp-surface0); flex-shrink:0; }
.manage-count { font-size:11px; color:var(--ctp-overlay0); white-space:nowrap; flex-shrink:0; }
.manage-loading { display:flex; align-items:center; justify-content:center; padding:40px; }
.mc-list { flex:1; overflow-y:auto; padding:8px 10px; display:flex; flex-direction:column; gap:5px; }

/* Individual word item */
.mc-item {
  border-radius:10px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0);
  transition:border-color .15s;
}
.mc-item:hover { border-color:var(--ctp-surface2); }
.mc-item.mc-item-open { border-color:var(--ctp-mauve); background:var(--ctp-base); }
.mc-row {
  display:flex; align-items:center; justify-content:space-between;
  padding:8px 10px; cursor:pointer; gap:8px; user-select:none;
}
.mc-main { display:flex; align-items:baseline; gap:10px; flex:1; min-width:0; }
.mc-word { font-size:15px; color:var(--ctp-text); line-height:1.3; flex-shrink:0; font-family:var(--font-jp); }
.mc-reading { font-size:11px; color:var(--ctp-blue); font-family:var(--font-jp); }
.mc-badges { display:flex; align-items:center; gap:7px; flex-shrink:0; }
.mc-badge { font-size:10px; padding:2px 7px; background:var(--ctp-surface0); border-radius:4px; color:var(--ctp-subtext0); }
.freq-dot { width:7px; height:7px; border-radius:50%; flex-shrink:0; }
.expand-chevron { color:var(--ctp-overlay0); transition:transform .2s; flex-shrink:0; }
.expand-chevron.rotated { transform:rotate(180deg); }
.interval-badge { font-size:9px; padding:2px 6px; background:var(--ctp-surface0); border-radius:4px; color:var(--ctp-subtext0); }

/* Expanded detail */
.mc-detail {
  padding:12px 14px 14px; border-top:1px solid var(--ctp-surface0);
  display:flex; flex-direction:column; gap:12px;
}
.mc-fields { display:flex; flex-direction:column; gap:8px; }
.mc-field { display:flex; gap:12px; align-items:flex-start; }
.mc-flabel {
  font-size:9px; font-weight:700; letter-spacing:.12em; text-transform:uppercase;
  color:var(--ctp-mauve); min-width:30px; flex-shrink:0; padding-top:3px;
}
.mc-fval { font-size:13px; color:var(--ctp-subtext1); line-height:1.7; flex:1; }
.mc-ex { font-size:12px; color:var(--ctp-overlay1); line-height:1.8; }
.mc-srs { font-size:11px !important; color:var(--ctp-overlay0) !important; }

.mc-actions-row { display:flex; gap:8px; }
.mc-act-btn {
  display:flex; align-items:center; gap:6px;
  padding:7px 12px; border:none; border-radius:7px;
  font-size:12px; font-family:var(--font-ui); cursor:pointer; transition:all .15s;
}
.mc-act-btn.forgotten { background:rgba(249,226,175,.1); color:var(--ctp-yellow); border:1px solid rgba(249,226,175,.2); }
.mc-act-btn.forgotten:hover { background:rgba(249,226,175,.18); }
.mc-act-btn.delete { background:rgba(243,139,168,.1); color:var(--ctp-red); border:1px solid rgba(243,139,168,.2); }
.mc-act-btn.delete:hover { background:rgba(243,139,168,.18); }

.mc-rewrite { display:flex; flex-direction:column; gap:6px; border-top:1px solid var(--ctp-surface0); padding-top:12px; }
.mc-prompt {
  width:100%; background:var(--ctp-base); border:1px solid var(--ctp-surface1);
  border-radius:7px; color:var(--ctp-text); font-family:var(--font-ui);
  font-size:12px; padding:8px 10px; resize:vertical; outline:none; line-height:1.5;
  min-height:60px;
}
.mc-prompt:focus { border-color:var(--ctp-mauve); }
.mc-rewrite-btn {
  padding:8px 14px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2);
  border-radius:7px; color:var(--ctp-lavender); font-size:12px; font-family:var(--font-ui);
  cursor:pointer; transition:all .15s; align-self:flex-start;
}
.mc-rewrite-btn:hover:not(:disabled) { background:var(--ctp-surface1); border-color:var(--ctp-lavender); }
.mc-rewrite-btn:disabled { opacity:.4; cursor:not-allowed; }

/* Dict prompt area */
.dict-prompt-wrap { display:flex; flex-direction:column; gap:6px; margin-top:4px; border-top:1px solid var(--ctp-surface0); padding-top:8px; }
.mc-prompt-btn { padding:6px 12px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:6px; color:var(--ctp-lavender); font-size:11px; font-family:var(--font-ui); cursor:pointer; transition:all .15s; }
.mc-prompt-btn:hover:not(:disabled) { background:var(--ctp-surface1); border-color:var(--ctp-lavender); }
.mc-prompt-btn:disabled { opacity:.4; cursor:not-allowed; }

.main { flex:1; overflow:hidden; display:flex; flex-direction:column; min-width:0; }
.dict-meaning, .dict-ex, .mc-fval, .mc-ex { white-space:pre-line; }
.dict-others { font-size:11px; color:var(--ctp-subtext0); margin:8px 0; }
.packs { display:flex; flex-direction:column; gap:6px; }
.pack { display:flex; align-items:center; gap:5px; padding:8px; background:var(--ctp-base); border-radius:7px; }
.pack-main { flex:1; min-width:0; }
.pack-name { font-size:12px; color:var(--ctp-text); }
.pack-name span, .pack-info { font-size:10px; color:var(--ctp-subtext0); }
.pack-credit { font-size:9px; color:var(--ctp-overlay0); }
.matches { display:flex; flex-direction:column; gap:4px; }
.match { display:block; width:100%; text-align:left; padding:6px 8px; background:var(--ctp-base); border:1px solid var(--ctp-surface0); border-radius:7px; color:var(--ctp-subtext0); font-size:11px; font-family:var(--font-ui); cursor:pointer; }
.match:hover { border-color:var(--ctp-mauve); }
.match-word { font-size:16px; color:var(--ctp-text); }
.match-common { font-size:9px; color:var(--ctp-green); }
.dict-others .match { margin-top:4px; }
.article-words { display:flex; flex-direction:column; gap:4px; max-height:320px; overflow-y:auto; }
.article-row { display:flex; align-items:flex-start; gap:6px; }
.article-row label { flex:1; min-width:0; cursor:pointer; }
.known-btn { flex-shrink:0; background:none; border:none; padding:3px 0; font-size:10px; font-family:var(--font-ui); color:var(--ctp-overlay1); cursor:pointer; }
.known-btn:hover { color:var(--ctp-green); }
@media (hover: none) { .deck-actions { display:flex; } }
@media (max-width: 768px) {
  .shell { flex-direction:column; }
  .phone-bar { display:flex; align-items:center; gap:10px; padding:4px 8px; background:var(--ctp-mantle); border-bottom:1px solid var(--ctp-surface0); flex-shrink:0; }
  .menu-btn { width:44px; height:44px; background:none; border:none; color:var(--ctp-text); font-size:20px; cursor:pointer; }
  .phone-title { font-size:15px; font-weight:600; }
  .sidebar { display:none; width:100%; min-width:0; flex:1; border-right:none; }
  .sidebar.open { display:flex; }
  .sidebar.open ~ .main { display:none; }
  .brand { display:none; }
  .main { min-height:0; }
  /* Finger-sized controls, and 16px inputs so iPhones don't zoom in */
  .nav-tabs button { font-size:14px; padding:14px 2px; }
  .deck-item-btn { font-size:16px; padding:13px 10px; }
  .icon-btn, .icon-btn-sm { padding:12px; }
  .import-toggle, .btn-primary, .btn-ghost, .btn-save-deck, .mc-act-btn, .mc-rewrite-btn { font-size:14px; padding:12px; }
  .import-panel textarea, .search-input, .deck-form-input, .mc-prompt, .dict-edit-field, .dict-edit-eng { font-size:16px; }
  .spell-chip, .dict-word-chip, .known-btn { font-size:14px; padding:9px 13px; }
  .dict-meaning, .dict-ex, .mc-fval, .match { font-size:14px; }
  .import-meta, .dict-hint, .pack-info, .pack-credit, .lang-priority-note, .section-hdr, .stat-l { font-size:12px; }
  .side-links a { font-size:14px; padding:13px 8px; }
}
.side-links { margin-top:auto; display:flex; flex-wrap:wrap; gap:4px; padding:10px; border-top:1px solid var(--ctp-surface0); flex-shrink:0; }
.side-links a { flex:1; text-align:center; padding:7px 8px; border-radius:7px; font-size:11px; color:var(--ctp-subtext0); text-decoration:none; white-space:nowrap; }
.side-links a:hover { background:var(--ctp-surface0); }
.side-links a.active { background:var(--ctp-surface0); color:var(--ctp-mauve); }
.article-opt { font-size:11px; color:var(--ctp-subtext0); }
</style>
