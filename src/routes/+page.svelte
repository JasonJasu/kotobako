<script lang="ts">
  import { getContext, onMount, untrack } from 'svelte';
  import { nextInterval } from '$lib/srs-client';

  const app: any = getContext('app');

  // ── Grid — absolute-positioned cells, nothing ever shifts ────────────
  let boardEl: HTMLElement;
  let cellW = $state(200);
  let cellH = $state(300);
  let gridCols = $state(5);
  let gridRows = $state(3);
  let GRID_SIZE = $derived(gridCols * gridRows);

  const GAP = 12, PAD = 14;

  function calcGrid() {
    if (!boardEl) return;
    const W = boardEl.clientWidth;
    const H = boardEl.clientHeight;
    const cols = Math.max(1, Math.min(5, Math.floor((W - PAD*2 + GAP) / (200 + GAP))));
    const rows = Math.max(1, Math.min(4, Math.floor((H - PAD*2 + GAP) / (240 + GAP))));
    const cw = Math.floor((W - PAD*2 - GAP*(cols-1)) / cols);
    const ch = Math.floor((H - PAD*2 - GAP*(rows-1)) / rows);
    gridCols = cols; gridRows = rows;
    cellW = cw; cellH = ch;
  }

  // Compute absolute position of each slot
  function slotPos(idx: number) {
    const col = idx % gridCols;
    const row = Math.floor(idx / gridCols);
    return { left: PAD + col*(cellW+GAP), top: PAD + row*(cellH+GAP) };
  }

  // ── Cards — keyed by slot index, card content changes independently ──
  // CRITICAL: slots[] holds only card data. Animation state is in SEPARATE arrays
  // so that animating a slot never causes the card DOM to remount.
  let slots: (any | null)[] = $state([]);
  let slotAnimOut: boolean[] = $state([]);
  let slotAnimIn: boolean[] = $state([]);

  function initSlots(n: number) {
    slots = Array(n).fill(null);
    slotAnimOut = Array(n).fill(false);
    slotAnimIn = Array(n).fill(false);
  }

  let flipped = $state(new Set<string>());
  let drag: Record<string, { x: number; startX: number; on: boolean }> = $state({});
  let loading = $state(true);
  let generatingDiscovery = $state(false);
  let discoveryError = $state('');
  let stats: any = $state({ total: 0, due: 0, learned: 0, reviewedToday: 0 });

  // Word popup
  type WordPopup = { cardId: string; word: string; lang: string; reading: string; x: number; y: number; data: any; loading: boolean };
  let wordPopup: WordPopup | null = $state(null);
  let addingPopupWord = $state(false);
  let popupEditing = $state(false);
  let popupError = $state('');

  function applyPopupEdit() {
    if (!popupEdits || !wordPopup) return;
    wordPopup = { ...wordPopup, data: { ...wordPopup.data, ...popupEdits, _edits: popupEdits } };
    popupEditing = false; popupEdits = null;
  }
  let popupEdits: { meaning: string; translation: string } | null = $state(null);

  // Audio — per-key progress 0..1 for the 3s circle
  let audioProgress: Record<string, number> = $state({});
  let audioRafIds: Record<string, number> = {};
  let audioTimers: Record<string, ReturnType<typeof setTimeout>> = {};
  let currentAudio: HTMLAudioElement | null = null;

  let langFilter = $state('all');

  // ── Stats ─────────────────────────────────────────────────────────────
  async function loadStats() {
    const id = app.deckId; if (!id) return;
    stats = await fetch(`/api/stats?deck_id=${id}`).then(r => r.json()).catch(() => stats);
  }

  // ── Load cards ────────────────────────────────────────────────────────
  async function loadCards() {
    loading = true;
    const id = app.deckId;
    if (!id) { loading = false; return; }
    const r = await fetch(`/api/cards?deck_id=${id}&due=1&limit=80`);
    let cards: any[] = await r.json();
    if (!Array.isArray(cards)) cards = [];
    if (langFilter !== 'all') cards = cards.filter((c: any) => c.language === langFilter);

    const n = GRID_SIZE;
    const newSlots: (any | null)[] = Array.from({ length: n }, (_, i) => cards[i] ?? null);
    slots = newSlots;
    slotAnimOut = Array(n).fill(false);
    slotAnimIn = Array(n).fill(false);
    flipped = new Set();
    loading = false;
    await loadStats();
  }

  function getLanguages() {
    const langs = new Set(slots.map(s => s?.language).filter(Boolean));
    return ['all', ...Array.from(langs)];
  }

  function flip(id: string) {
    const n = new Set(flipped);
    n.has(id) ? n.delete(id) : n.add(id);
    flipped = n;
  }

  // ── Review — direct property writes, zero re-render of other slots ───
  // Critical: slots is $state([]) — writing slots[i].prop is fine-grained.
  // Writing slots[i] = newObj triggers diffing of that slot only.
  // app.bump() is NOT called here — that would trigger loadCards() on sidebar.
  // Instead we call loadStats() directly for the due counter.
  async function review(card: any, quality: number, slotIdx: number) {
    if (slotAnimOut[slotIdx]) return;

    // Start fade out — old card stays in slot while fading
    slotAnimOut[slotIdx] = true;

    // Fire review and fetch replacement in parallel with the fade
    fetch(`/api/cards/${card.id}?action=review`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality })
    }).then(r => r.json()).then(res => { if (res.needs_hint) loadHint(card.id); });

    const id = app.deckId;
    const usedIds = new Set(slots.filter(Boolean).map((c: any) => c?.id));
    const freshPromise = id
      ? fetch(`/api/cards?deck_id=${id}&due=1&limit=40`)
          .then(r => r.json())
          .then((cards: any[]) => cards.find((c: any) => !usedIds.has(c.id) && (langFilter === 'all' || c.language === langFilter)))
          .catch(() => null)
      : Promise.resolve(null);

    // Wait for fade
    await new Promise(r => setTimeout(r, 300));
    const fresh = await freshPromise;

    // Swap directly: old card → new card (never goes through null)
    // If no fresh card found, leave as null (truly empty)
    slots[slotIdx] = fresh ?? null;
    slotAnimOut[slotIdx] = false;

    if (fresh) {
      slotAnimIn[slotIdx] = true;
      setTimeout(() => { slotAnimIn[slotIdx] = false; }, 420);
    }

    loadStats();
  }

  async function fillSlot(idx: number) {
    const id = app.deckId; if (!id) return;
    const usedIds = new Set(slots.filter(Boolean).map((c: any) => c?.id));
    const r = await fetch(`/api/cards?deck_id=${id}&due=1&limit=40`);
    const cards: any[] = await r.json();
    const fresh = cards.find((c: any) => !usedIds.has(c.id) && (langFilter === 'all' || c.language === langFilter));
    if (!fresh) return;
    slots[idx] = fresh;
    slotAnimIn[idx] = true;
    setTimeout(() => { slotAnimIn[idx] = false; }, 420);
  }

  async function loadHint(id: string) {
    const r = await fetch(`/api/cards/${id}?action=hint`, { method: 'POST' });
    if (!r.ok) return;
    const { hint } = await r.json();
    const idx = slots.findIndex(s => s?.id === id);
    if (idx >= 0) slots[idx]._hint = hint ?? 'No kanji hint for this word';
  }

  async function generateDiscovery() {
    generatingDiscovery = true; discoveryError = '';
    try {
      const r = await fetch('/api/discovery', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deck_id: app.deckId, language: langFilter === 'all' ? null : langFilter })
      });
      if (!r.ok) { discoveryError = (await r.json()).error ?? 'Failed'; return; }
      const card = await r.json();
      const targetIdx = slots.findIndex(s => s === null);
      const idx = targetIdx >= 0 ? targetIdx : slots.length - 1;
      slots[idx] = card;
      slotAnimIn[idx] = true;
      setTimeout(() => { slotAnimIn[idx] = false; }, 420);
      loadStats();
    } catch (e: any) { discoveryError = e.message; }
    finally { generatingDiscovery = false; }
  }

  // ── Drag ──────────────────────────────────────────────────────────────
  function pdown(e: PointerEvent, id: string) {
    if ((e.target as HTMLElement).closest('.rev-btns,.easier-btn,.word-tok,button,a')) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag = { ...drag, [id]: { x: 0, startX: e.clientX, on: true } };
  }
  function pmove(e: PointerEvent, id: string) {
    const s = drag[id]; if (!s?.on) return;
    drag = { ...drag, [id]: { ...s, x: e.clientX - s.startX } };
  }
  async function pup(e: PointerEvent, card: any, idx: number) {
    const s = drag[card.id]; if (!s?.on) return;
    const dx = s.x;
    drag = { ...drag, [card.id]: { ...s, on: false, x: 0 } };
    if (Math.abs(dx) > 80) await review(card, dx > 0 ? 4 : 1, idx);
  }
  function cardDragStyle(id: string) {
    const s = drag[id];
    if (!s?.on || Math.abs(s.x) < 4) return '';
    return `transform:translateX(${s.x}px) rotate(${s.x*0.04}deg);opacity:${Math.max(0,1-Math.abs(s.x)/200)};transition:none`;
  }

  // ── Audio — animated progress circle ────────────────────────────────
  const AUDIO_DELAY = 3000;
  function startAudioTimer(key: string, word: string, lang: string, reading: string) {
    stopAudioTimer(key);
    const start = performance.now();
    audioProgress = { ...audioProgress, [key]: 0 };
    function tick(now: number) {
      const p = Math.min(1, (now - start) / AUDIO_DELAY);
      audioProgress = { ...audioProgress, [key]: p };
      if (p < 1) { audioRafIds[key] = requestAnimationFrame(tick); }
      else { delete audioRafIds[key]; playAudio(word, lang, reading, key); }
    }
    audioRafIds[key] = requestAnimationFrame(tick);
  }
  function stopAudioTimer(key: string) {
    if (audioRafIds[key]) { cancelAnimationFrame(audioRafIds[key]); delete audioRafIds[key]; }
    clearTimeout(audioTimers[key]); delete audioTimers[key];
    const ap = { ...audioProgress }; delete ap[key]; audioProgress = ap;
  }
  async function playAudio(word: string, lang: string, reading: string, key: string) {
    try {
      if (currentAudio) { currentAudio.pause(); currentAudio = null; }
      const ttsWord = lang === 'Japanese' && reading ? reading : word;
      const audio = new Audio(`/api/audio?word=${encodeURIComponent(ttsWord)}&lang=${encodeURIComponent(lang)}&reading=${encodeURIComponent(reading)}`);
      currentAudio = audio;
      audioProgress = { ...audioProgress, [key]: 1.01 }; // >1 = playing
      audio.onended = () => { const ap = { ...audioProgress }; delete ap[key]; audioProgress = ap; };
      await audio.play();
    } catch { const ap = { ...audioProgress }; delete ap[key]; audioProgress = ap; }
  }

  // SVG arc for progress circle
  function arcPath(progress: number, r = 10): string {
    const clamp = Math.min(0.9999, progress);
    const angle = clamp * 2 * Math.PI - Math.PI/2;
    const x = 12 + r * Math.cos(angle);
    const y = 12 + r * Math.sin(angle);
    const large = clamp > 0.5 ? 1 : 0;
    return `M 12 ${12 - r} A ${r} ${r} 0 ${large} 1 ${x} ${y}`;
  }

  // ── Inline word click ─────────────────────────────────────────────────
  async function onWordClick(e: MouseEvent, cardId: string, word: string, lang: string, reading: string, context: string) {
    e.stopPropagation();
    if (wordPopup?.word === word && !wordPopup.loading) return; // already loaded
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const x = Math.min(rect.left, window.innerWidth - 260);
    const y = Math.max(rect.top - 170, 10);
    wordPopup = { cardId, word, lang, reading, x, y, data: null, loading: true };
    popupEditing = false; popupEdits = null; popupError = '';
    let data: any;
    try {
      data = await fetch(`/api/dictionary?word=${encodeURIComponent(word)}&lang=${encodeURIComponent(lang)}`).then(r => r.json());
    } catch { data = { error: 'Lookup failed' }; }
    // Ignore the answer if another word was clicked (or the popup closed) meanwhile
    if (wordPopup?.word === word && wordPopup.loading) {
      wordPopup = { ...wordPopup, word: data.word ?? word, data, loading: false };
    }
  }

  async function addPopupWordToDeck() {
    if (!wordPopup || !app.deckId) return;
    addingPopupWord = true; popupError = '';
    try {
      const r = await fetch('/api/dictionary', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: wordPopup.word, deck_id: app.deckId, edits: wordPopup.data?._edits })
      });
      if (!r.ok) { popupError = (await r.json()).error ?? 'Could not save'; return; }
      await loadStats(); app.bump();
      wordPopup = null;
    } catch { popupError = 'Could not save'; }
    finally { addingPopupWord = false; }
  }

  // ── Tokenizer — uses the card's words array for accurate splitting ──
  // When card.words is available, we match those exact strings first (longest match),
  // then fall back to regex for everything else.
  function tokenize(text: string, lang: string, skipWord?: string, knownWords?: string[]): { t: string; click: boolean }[] {
    if (!text) return [];

    // If we have known words, use them as split points
    if (knownWords && knownWords.length > 0) {
      // Sort longest first so 不審者 matches before 不審
      const sorted = [...knownWords, ...(skipWord ? [skipWord] : [])].sort((a, b) => b.length - a.length);
      const escaped = sorted.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const re = new RegExp(`(${escaped.join('|')})`, 'g');
      const parts: { t: string; click: boolean }[] = [];
      let last = 0;
      for (const m of text.matchAll(re)) {
        if (m.index! > last) {
          // Gap between matches — tokenize with regex fallback
          parts.push(...regexTokenize(text.slice(last, m.index!), lang, skipWord));
        }
        const t = m[0];
        parts.push({ t, click: t !== skipWord && t.trim().length > 0 });
        last = m.index! + t.length;
      }
      if (last < text.length) parts.push(...regexTokenize(text.slice(last), lang, skipWord));
      return parts;
    }

    return regexTokenize(text, lang, skipWord);
  }

  // Definitions are in English, so for these languages their words can't be looked up
  function tokenizeMeaning(card: any) {
    if (['French', 'Spanish', 'Russian'].includes(card.language)) return [{ t: card.meaning, click: false }];
    return tokenize(card.meaning, card.language, card.word, card.words);
  }

  function regexTokenize(text: string, lang: string, skipWord?: string): { t: string; click: boolean }[] {
    if (!text) return [];
    let parts: string[];
    if (lang === 'Japanese') {
      // kanji (1-4) + optional okurigana hiragana (0-4) | kana run | other
      parts = text.match(/[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}[\u3040-\u309F]{0,4}|[\u3040-\u309F\u30A0-\u30FF]{1,6}|[^\u3040-\u30FF\u4E00-\u9FFF\uF900-\uFAFF]+/g) ?? [text];
    } else if (lang === 'Chinese') {
      parts = text.match(/[\u4E00-\u9FFF\uF900-\uFAFF]{1,4}|[^\u4E00-\u9FFF\uF900-\uFAFF]+/g) ?? [text];
    } else if (lang === 'Korean') {
      parts = text.match(/[\uAC00-\uD7AF]{1,3}|[^\uAC00-\uD7AF]+/g) ?? [text];
    } else {
      parts = text.match(/[a-zA-Z\u00C0-\u024F\u0400-\u04FF''-]{2,}|[^a-zA-Z\u00C0-\u024F\u0400-\u04FF''-]+/g) ?? [text];
    }
    return parts.map(t => ({
      t,
      click: t !== skipWord && t.trim().length > 0 && (
        lang === 'Japanese' ? /[\u3040-\u30FF\u4E00-\u9FFF]/.test(t) :
        lang === 'Korean'   ? /[\uAC00-\uD7AF]/.test(t) :
        lang === 'Chinese'  ? /[\u4E00-\u9FFF]/.test(t) :
        /^[a-zA-Z\u00C0-\u024F\u0400-\u04FF''-]{2,}$/.test(t)
      )
    }));
  }

  // ── Helpers ───────────────────────────────────────────────────────────
  function freqColor(f: string) { return f==='common'?'var(--ctp-green)':f==='rare'?'var(--ctp-red)':'var(--ctp-yellow)'; }
  function diffColor(d: string) { return d==='beginner'?'var(--ctp-green)':d==='advanced'?'var(--ctp-red)':'var(--ctp-peach)'; }
  function posColor(wc: string) {
    const m: Record<string,string> = { noun:'var(--ctp-blue)',verb:'var(--ctp-maroon)',adjective:'var(--ctp-green)',adverb:'var(--ctp-yellow)',expression:'var(--ctp-mauve)' };
    return m[wc] ?? 'var(--ctp-overlay1)';
  }

  let mounted = $state(false);

  onMount(() => {
    calcGrid();
    const ro = new ResizeObserver(calcGrid);
    if (boardEl) ro.observe(boardEl);
    mounted = true;
    // Load cards on mount now that boardEl is ready
    if (app.deckId && GRID_SIZE > 0) loadCards();
    return () => ro.disconnect();
  });

  // Only reload when deck actually changes (not on bump/stats refresh)
  let lastDeckId = $state('');
  $effect(() => {
    const deckId = app.deckId;
    if (!mounted) return;
    if (deckId && deckId !== lastDeckId) {
      lastDeckId = deckId;
      loadCards();
    }
  });
  // Cards were added elsewhere: put them in empty slots, leaving the cards on the board alone
  async function fillEmptySlots() {
    const id = app.deckId;
    if (loading || !id || !slots.includes(null)) return;
    const cards: any[] = await fetch(`/api/cards?deck_id=${id}&due=1&limit=80`).then(r => r.json()).catch(() => []);
    if (app.deckId !== id || loading) return;
    const shown = new Set(slots.map(s => s?.id));
    const fresh = cards.filter(c => !shown.has(c.id) && !c._fallback && (langFilter === 'all' || c.language === langFilter));
    slots.forEach((s, i) => { if (s === null && !slotAnimOut[i] && fresh.length) slots[i] = fresh.shift(); });
    loadStats();
  }
  $effect(() => {
    app.refresh;
    if (mounted) untrack(fillEmptySlots);
  });
  $effect(() => {
    if (wordPopup) {
      const h = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.word-popup')) wordPopup = null; };
      setTimeout(() => document.addEventListener('click', h, { once: true }), 10);
    }
  });
</script>

<!-- ── Word popup ── -->
{#if wordPopup}
  <div class="word-popup" style="left:{wordPopup.x}px;top:{wordPopup.y}px" onclick={e=>e.stopPropagation()}>
    {#if wordPopup.loading}
      <div class="wp-shimmer">
        <div class="sk-row"><div class="sk-word"></div><div class="sk-badge"></div></div>
        <div class="sk-line"></div>
        <div class="sk-line short"></div>
        <div class="sk-line short2"></div>
      </div>
    {:else}
      <div class="wp-header">
        <span class="wp-word jp">{wordPopup.word}</span>
        {#if wordPopup.data?.reading && !popupEditing}
          <span class="wp-reading jp">{wordPopup.data.reading}</span>
        {/if}
        {#if !wordPopup.data?.error}
        <div class="wp-header-btns">
          <button class="wp-icon-btn" class:active={popupEditing} title={popupEditing ? 'Cancel edit' : 'Edit'}
            onclick={() => {
              if (!popupEditing) popupEdits = { meaning: wordPopup!.data?.meaning ?? '', translation: wordPopup!.data?.translation ?? '' };
              else popupEdits = null;
              popupEditing = !popupEditing;
            }}>
            {popupEditing ? '✕' : '✎'}
          </button>
        </div>
        {/if}
      </div>

      {#if wordPopup.data?.error}
        <div class="wp-eng">{wordPopup.data.error}</div>
      {:else if popupEditing && popupEdits}
        <textarea class="wp-edit-field jp" rows="3"
          value={popupEdits.meaning}
          oninput={(e) => { if (popupEdits) popupEdits = { ...popupEdits, meaning: (e.target as HTMLTextAreaElement).value }; }}></textarea>
        <input class="wp-edit-eng" type="text" placeholder="English translation"
          value={popupEdits.translation}
          oninput={(e) => { if (popupEdits) popupEdits = { ...popupEdits, translation: (e.target as HTMLInputElement).value }; }} />
        <div class="wp-edit-actions">
          <button class="wp-action-btn apply" onclick={() => applyPopupEdit()}>✓ Apply</button>
        </div>
      {:else}
        <div class="wp-meaning jp">{wordPopup.data?.meaning}</div>
        {#if wordPopup.data?.translation && !wordPopup.data.meaning?.includes(wordPopup.data.translation)}<div class="wp-eng">🌐 {wordPopup.data.translation}</div>{/if}

        <!-- Words from dictionary response — clickable chips -->
        {#if wordPopup.data?.words?.length}
          <div class="wp-words">
            {#each wordPopup.data.words as w}
              <button class="wp-word-chip jp"
                onclick={(e) => { e.stopPropagation(); onWordClick(e, wordPopup!.cardId, w, wordPopup!.lang, '', w); }}>
                {w}
              </button>
            {/each}
          </div>
        {/if}

        {#if popupError}<div class="wp-eng">{popupError}</div>{/if}
        <button class="wp-add" onclick={() => addPopupWordToDeck()} disabled={addingPopupWord}>
          {addingPopupWord ? 'Adding…' : wordPopup.data?.in_deck && !wordPopup.data._edits ? '✓ In a deck' : '＋ Save to deck'}
        </button>
      {/if}
    {/if}
  </div>
{/if}

<div class="page" onclick={() => wordPopup = null}>
  <!-- ── Toolbar ── -->
  <div class="toolbar">
    <div class="tl">
      <span class="page-title">Flash Board</span>
      <span class="stat-pill due">{stats.due} due</span>
      {#if stats.reviewedToday > 0}
        <span class="stat-pill ok">✓ {stats.reviewedToday} today</span>
      {/if}
    </div>
    <div class="tr">
      <div class="lang-pills">
        {#each getLanguages() as lg}
          <button class="lpill" class:on={langFilter===lg} onclick={() => { langFilter=lg; loadCards(); }}>
            {lg === 'all' ? 'All' : lg}
          </button>
        {/each}
      </div>
      <button class="disc-btn" onclick={generateDiscovery} disabled={generatingDiscovery || !app.deckId}>
        {#if generatingDiscovery}<span class="spin">✦</span> …{:else}✦ Discover{/if}
      </button>
      {#if discoveryError}<span class="disc-err" onclick={() => discoveryError=''}>{discoveryError} ✕</span>{/if}
    </div>
  </div>

  <!-- ── Board — absolute positioned cells, NOTHING shifts ── -->
  <div class="board" bind:this={boardEl}>
    {#if loading}
      {#each Array(GRID_SIZE) as _, i (i)}
        {@const pos = slotPos(i)}
        <div class="cell sk-cell"
          style="left:{pos.left}px;top:{pos.top}px;width:{cellW}px;height:{cellH}px">
          <div class="sk-word big"></div>
          <div class="sk-line"></div>
          <div class="sk-line short"></div>
          <div class="sk-line short2"></div>
        </div>
      {/each}
    {:else}
      {#each slots as slot, idx (idx)}
        {@const pos = slotPos(idx)}
        <div class="cell"
          style="left:{pos.left}px;top:{pos.top}px;width:{cellW}px;height:{cellH}px"
          class:cell-out={slotAnimOut[idx]}
          class:cell-in={slotAnimIn[idx]}>

          {#if slot !== null}
            {@const card = slot}
            {@const isFlipped = flipped.has(card.id)}
            {@const dx = drag[card.id]?.x ?? 0}
            {@const dragOn = drag[card.id]?.on}
            {@const audioKey = card.id}

            <div class="card-wrap"
              style="{cardDragStyle(card.id)};width:{cellW}px;height:{cellH}px"
              onpointerdown={e => pdown(e, card.id)}
              onpointermove={e => pmove(e, card.id)}
              onpointerup={e => pup(e, card, idx)}>

              {#if dragOn && dx > 30}<div class="swipe-ind r">✓</div>{/if}
              {#if dragOn && dx < -30}<div class="swipe-ind l">✗</div>{/if}
              {#if card.is_discovery}<div class="disc-badge">✦</div>{/if}
              {#if card._fallback}<div class="repeat-badge">↺</div>{/if}
              <div class="freq-stripe" style="background:{freqColor(card.frequency_hint??'sometimes')}"></div>

              <div class="card-scene" style="height:{cellH}px">
                <div class="card-3d preserve-3d" class:flipped={isFlipped} style="height:{cellH}px">

                  <!-- FRONT -->
                  <div class="card-face card-front backface-hidden" onclick={() => flip(card.id)}>
                    <div class="cf-top">
                      <span class="lang-tag" style="color:{diffColor(card.difficulty_hint)}">{card.language}</span>
                      {#if card.word_class && card.word_class !== 'other'}
                        <span class="pos-tag" style="color:{posColor(card.word_class)}">{card.word_class}</span>
                      {/if}
                      <span class="interval-tag">{nextInterval(card, 4)}</span>
                    </div>
                    <div class="cf-center">
                      <div class="word-audio-wrap"
                        onmouseenter={() => startAudioTimer(audioKey, card.word, card.language, card.reading??'')}
                        onmouseleave={() => stopAudioTimer(audioKey)}>
                        <div class="front-word jp">{card.word}</div>
                        <!-- Progress circle top-right -->
                        {#if audioProgress[audioKey] !== undefined}
                          <svg class="audio-circle" class:playing={audioProgress[audioKey] > 1} viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="10" class="arc-bg"/>
                            {#if audioProgress[audioKey] <= 1}
                              <path d={arcPath(audioProgress[audioKey])} class="arc-fill" fill="none" stroke-width="2" stroke-linecap="round"/>
                            {:else}
                              <circle cx="12" cy="12" r="4" class="arc-dot"/>
                            {/if}
                          </svg>
                        {:else}
                          <div class="audio-hint">🔈 3s</div>
                        {/if}
                      </div>
                      {#if card.reading}
                        <div class="front-reading jp">{card.reading}</div>
                      {/if}
                    </div>
                    <div class="cf-bot"><span class="flip-cue">tap to reveal</span></div>
                  </div>

                  <!-- BACK -->
                  <div class="card-face card-back backface-hidden rotate-y-180">
                    <div class="cb-inner">
                      <div class="cb-hdr">
                        <div class="cb-word-wrap"
                          onmouseenter={() => startAudioTimer(audioKey+'-b', card.word, card.language, card.reading??'')}
                          onmouseleave={() => stopAudioTimer(audioKey+'-b')}>
                          <div class="cb-word jp">{card.word}
                            {#if audioProgress[audioKey+'-b'] !== undefined}
                              <svg class="audio-circle sm" class:playing={audioProgress[audioKey+'-b']>1} viewBox="0 0 24 24">
                                <circle cx="12" cy="12" r="10" class="arc-bg"/>
                                {#if audioProgress[audioKey+'-b'] <= 1}
                                  <path d={arcPath(audioProgress[audioKey+'-b'])} class="arc-fill" fill="none" stroke-width="2.5" stroke-linecap="round"/>
                                {:else}
                                  <circle cx="12" cy="12" r="4" class="arc-dot"/>
                                {/if}
                              </svg>
                            {/if}
                          </div>
                          {#if card.reading}<div class="cb-reading jp">{card.reading}</div>{/if}
                        </div>
                        <div class="en-tip">
                          <div class="en-btn">EN</div>
                          <div class="en-pop">
                            <div class="en-trans">{card.translation}</div>
                            {#if card.word_class && card.word_class !== 'other'}
                              <div class="en-pos" style="color:{posColor(card.word_class)}">{card.word_class}</div>
                            {/if}
                          </div>
                        </div>
                      </div>

                      <div class="cb-body">
                        <div class="meaning-sect">
                          <div class="sect-lbl" style="color:var(--ctp-mauve)">意味</div>
                          <div class="meaning-text jp">
                            {#each tokenizeMeaning(card) as tok}
                              {#if tok.click}
                                <span class="word-tok"
                                  onclick={(e) => onWordClick(e, card.id, tok.t, card.language, '', card.meaning)}
                                  onmouseenter={() => startAudioTimer(card.id+'m'+tok.t, tok.t, card.language, '')}
                                  onmouseleave={() => stopAudioTimer(card.id+'m'+tok.t)}>
                                  {tok.t}
                                  {#if audioProgress[card.id+'m'+tok.t] !== undefined}
                                    <svg class="tok-circle active" class:playing={audioProgress[card.id+'m'+tok.t]>1} viewBox="0 0 24 24">
                                      <circle cx="12" cy="12" r="10" class="arc-bg"/>
                                      {#if audioProgress[card.id+'m'+tok.t] <= 1}
                                        <path d={arcPath(audioProgress[card.id+'m'+tok.t])} class="arc-fill" fill="none" stroke-width="2.5" stroke-linecap="round"/>
                                      {:else}<circle cx="12" cy="12" r="4" class="arc-dot"/>{/if}
                                    </svg>
                                  {/if}
                                </span>
                              {:else}{tok.t}{/if}
                            {/each}
                          </div>
                        </div>

                        {#if card._hint}
                          <div class="mnem-sect">
                            <span class="mnem-ic">💡</span>
                            <span class="mnem-txt">{card._hint}</span>
                          </div>
                        {/if}

                        {#if card.examples?.length}
                          <div class="ex-sect">
                            <div class="sect-lbl" style="color:var(--ctp-blue)">例文</div>
                            {#each (card.examples ?? []).slice(0,2) as example}
                              {@const [ex, exEn] = example.split('\n')}
                              <div class="ex-line">
                                <span class="ex-dash">—</span>
                                <span class="ex-text jp">
                                  {#each tokenize(ex, card.language, card.word, card.words) as tok}
                                    {#if tok.click}
                                      <span class="word-tok"
                                        onclick={(e) => onWordClick(e, card.id, tok.t, card.language, '', ex)}
                                        onmouseenter={() => startAudioTimer(card.id+'e'+tok.t, tok.t, card.language, '')}
                                        onmouseleave={() => stopAudioTimer(card.id+'e'+tok.t)}>
                                        {tok.t}
                                        {#if audioProgress[card.id+'e'+tok.t] !== undefined}
                                          <svg class="tok-circle active" class:playing={audioProgress[card.id+'e'+tok.t]>1} viewBox="0 0 24 24">
                                            <circle cx="12" cy="12" r="10" class="arc-bg"/>
                                            {#if audioProgress[card.id+'e'+tok.t] <= 1}
                                              <path d={arcPath(audioProgress[card.id+'e'+tok.t])} class="arc-fill" fill="none" stroke-width="2.5" stroke-linecap="round"/>
                                            {:else}<circle cx="12" cy="12" r="4" class="arc-dot"/>{/if}
                                          </svg>
                                        {/if}
                                      </span>
                                    {:else}{tok.t}{/if}
                                  {/each}
                                  {#if exEn}<span class="ex-en">{exEn}</span>{/if}
                                </span>
                              </div>
                            {/each}
                          </div>
                        {/if}
                      </div>

                      <div class="easier-row">
                        {#if !card._hint && card.language === 'Japanese' && /[\u4E00-\u9FFF]/.test(card.word)}
                          <button class="easier-btn" onclick={(e)=>{e.stopPropagation();loadHint(card.id);}}>Can't remember? Kanji hint</button>
                        {/if}
                      </div>

                      <div class="rev-btns">
                        <button class="rb again" onclick={(e)=>{e.stopPropagation();review(card,1,idx);}}><span>Again</span><span class="ri">{nextInterval(card,1)}</span></button>
                        <button class="rb hard"  onclick={(e)=>{e.stopPropagation();review(card,2,idx);}}><span>Hard</span><span class="ri">{nextInterval(card,2)}</span></button>
                        <button class="rb good"  onclick={(e)=>{e.stopPropagation();review(card,4,idx);}}><span>Good</span><span class="ri">{nextInterval(card,4)}</span></button>
                        <button class="rb easy"  onclick={(e)=>{e.stopPropagation();review(card,5,idx);}}><span>Easy</span><span class="ri">{nextInterval(card,5)}</span></button>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          {/if}
        </div>
      {/each}
    {/if}
  </div>

  <div class="legend">
    <span>← swipe = Again</span>
    <span>hover word = 🔈 audio in 3s · tap word = lookup</span>
    <span>swipe → = Good</span>
  </div>
</div>

<style>
.page { display:flex; flex-direction:column; height:100%; overflow:hidden; background:var(--ctp-base); }

/* Toolbar */
.toolbar { display:flex; align-items:center; justify-content:space-between; padding:8px 14px; border-bottom:1px solid var(--ctp-surface0); flex-shrink:0; gap:10px; }
.tl,.tr { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
.page-title { font-size:13px; font-weight:600; color:var(--ctp-text); letter-spacing:.04em; }
.stat-pill { font-size:10px; padding:2px 8px; border-radius:20px; }
.stat-pill.due { background:rgba(243,139,168,.12); color:var(--ctp-red); border:1px solid rgba(243,139,168,.2); }
.stat-pill.ok  { background:rgba(166,227,161,.1);  color:var(--ctp-green); border:1px solid rgba(166,227,161,.2); }
.lang-pills { display:flex; gap:3px; }
.lpill { padding:2px 9px; border-radius:20px; font-size:10px; border:1px solid var(--ctp-surface1); background:none; color:var(--ctp-subtext0); cursor:pointer; font-family:var(--font-ui); transition:all .15s; }
.lpill:hover { border-color:var(--ctp-mauve); color:var(--ctp-mauve); }
.lpill.on { background:var(--ctp-mauve); border-color:var(--ctp-mauve); color:var(--ctp-crust); font-weight:600; }
.disc-btn { display:flex; align-items:center; gap:4px; padding:4px 11px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:7px; color:var(--ctp-lavender); font-size:11px; font-family:var(--font-ui); cursor:pointer; transition:all .15s; }
.disc-btn:hover:not(:disabled) { background:var(--ctp-surface1); border-color:var(--ctp-lavender); }
.disc-btn:disabled { opacity:.4; cursor:not-allowed; }
.disc-err { font-size:10px; color:var(--ctp-red); cursor:pointer; }
.spin { display:inline-block; animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }

/* Board — relative container, children absolutely positioned */
.board { flex:1; position:relative; overflow:hidden; }

/* Each cell is absolute — NEVER moves */
.cell {
  position:absolute;
  transition:opacity .32s ease, transform .32s ease;
}
.cell-out { opacity:0; transform:scale(.94); pointer-events:none; }
.cell-in  { animation:fade-in .38s cubic-bezier(0.23,1,0.32,1) both; }
@keyframes fade-in { from { opacity:0; transform:scale(.96); } }

.slot-empty { border-radius:12px; border:1px dashed var(--ctp-surface0); opacity:.18; }

/* Skeleton */
.sk-cell { border-radius:12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); padding:14px; display:flex; flex-direction:column; gap:10px; }

/* Card wrapper */
.card-wrap { position:relative; cursor:grab; user-select:none; touch-action:pan-y; }
.card-wrap:active { cursor:grabbing; }

.swipe-ind { position:absolute; top:8px; z-index:20; pointer-events:none; padding:2px 9px; border-radius:20px; font-size:11px; font-weight:700; }
.swipe-ind.r { right:8px; background:rgba(166,227,161,.2); color:var(--ctp-green); border:1px solid rgba(166,227,161,.4); }
.swipe-ind.l { left:8px;  background:rgba(243,139,168,.2); color:var(--ctp-red);   border:1px solid rgba(243,139,168,.4); }
.disc-badge { position:absolute; top:-6px; right:9px; z-index:10; padding:1px 7px; background:var(--ctp-lavender); border-radius:10px; font-size:9px; font-weight:800; color:var(--ctp-crust); letter-spacing:.07em; }
.repeat-badge { position:absolute; top:-6px; left:9px; z-index:10; padding:1px 7px; background:var(--ctp-surface1); border-radius:10px; font-size:9px; font-weight:700; color:var(--ctp-overlay1); }
.freq-stripe { position:absolute; bottom:0; left:12px; right:12px; height:3px; border-radius:2px; z-index:10; opacity:.6; }

/* 3D */
.card-scene { perspective:1100px; position:relative; }
.card-3d { position:relative; width:100%; transition:transform .45s cubic-bezier(0.23,1,0.32,1); }
.card-3d.flipped { transform:rotateY(180deg); }
.card-face { position:absolute; inset:0; border-radius:12px; overflow:hidden; }

/* FRONT — lighter shade */
.card-front { display:flex; flex-direction:column; padding:12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); cursor:pointer; }
.cf-top { display:flex; align-items:center; gap:5px; }
.lang-tag { font-size:9px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.pos-tag  { font-size:9px; padding:1px 5px; background:var(--ctp-surface0); border-radius:4px; }
.interval-tag { margin-left:auto; font-size:9px; color:var(--ctp-overlay0); }
.cf-center { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; }
.word-audio-wrap { position:relative; display:inline-flex; align-items:center; justify-content:center; }
.front-word { font-size:clamp(28px,4.5vw,52px); color:var(--ctp-text); line-height:1.1; text-align:center; }
.front-reading { font-size:12px; color:var(--ctp-blue); letter-spacing:.02em; }
.cf-bot { display:flex; justify-content:center; padding-top:4px; }
.flip-cue { font-size:9px; color:var(--ctp-overlay0); letter-spacing:.06em; }

/* Audio progress circle — always absolute, never shifts layout */
.audio-circle {
  position:absolute; top:-13px; right:-15px;
  width:22px; height:22px; pointer-events:none; z-index:5;
}
.audio-circle.sm {
  position:absolute; top:-8px; right:-10px;
  width:16px; height:16px;
}
/* Token circles: overlay in top-right of the token span, not inline */
.word-tok { position:relative; }
.tok-circle {
  position:absolute; top:-8px; right:-8px;
  width:12px; height:12px; pointer-events:none;
  display:none;
}
.word-tok:hover .tok-circle,
.tok-circle.active { display:block; }
.audio-hint {
  position:absolute; top:-14px; right:-18px;
  font-size:9px; color:var(--ctp-overlay0); white-space:nowrap; opacity:.45;
  pointer-events:none;
}
.arc-bg   { fill:none; stroke:var(--ctp-surface1); stroke-width:2; }
.arc-fill { stroke:var(--ctp-mauve); }
.arc-dot  { fill:var(--ctp-mauve); }
.audio-circle.playing .arc-dot,
.audio-circle.sm.playing .arc-dot { animation:pulse-dot .6s ease infinite alternate; }
@keyframes pulse-dot { from { r:2; } to { r:4; } }

/* BACK — header is mantle, body matches */
.card-back { background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); }
.cb-inner { display:flex; flex-direction:column; height:100%; }
.cb-hdr { display:flex; justify-content:space-between; align-items:flex-start; padding:9px 11px 7px; border-bottom:1px solid var(--ctp-surface0); background:var(--ctp-mantle); flex-shrink:0; }
.cb-word-wrap { display:flex; flex-direction:column; gap:1px; cursor:default; }
.cb-word { font-size:22px; color:var(--ctp-text); line-height:1.2; display:inline-flex; align-items:center; gap:5px; }
.cb-reading { font-size:11px; color:var(--ctp-blue); }

/* EN tooltip */
.en-tip { position:relative; flex-shrink:0; }
.en-btn { font-size:9px; font-weight:700; letter-spacing:.08em; padding:3px 7px; background:var(--ctp-surface1); border-radius:5px; color:var(--ctp-subtext0); cursor:help; border:1px solid var(--ctp-surface2); transition:all .15s; }
.en-tip:hover .en-btn { background:var(--ctp-surface2); color:var(--ctp-text); }
.en-pop { display:none; position:absolute; top:calc(100%+7px); right:0; min-width:160px; max-width:230px; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:9px; padding:8px 10px; box-shadow:0 8px 24px rgba(0,0,0,.6); z-index:200; }
.en-tip:hover .en-pop { display:block; }
.en-pop::before { content:''; position:absolute; bottom:100%; right:11px; border:6px solid transparent; border-bottom-color:var(--ctp-surface1); }
.en-pop::after  { content:''; position:absolute; bottom:100%; right:12px; border:5px solid transparent; border-bottom-color:var(--ctp-base); }
.en-trans { font-size:13px; color:var(--ctp-text); line-height:1.5; }
.en-pos   { font-size:10px; margin-top:3px; }

/* Body */
.cb-body { flex:1; overflow-y:auto; padding:8px 10px; display:flex; flex-direction:column; gap:8px; min-height:0; }
.sect-lbl { font-size:8px; letter-spacing:.14em; text-transform:uppercase; font-weight:700; margin-bottom:2px; }
.meaning-sect { display:flex; flex-direction:column; }
.meaning-text { font-size:14px; color:var(--ctp-text); line-height:1.9; }
.mnem-sect { display:flex; gap:6px; align-items:flex-start; padding:5px 8px; background:rgba(203,166,247,.07); border-left:3px solid var(--ctp-mauve); border-radius:0 5px 5px 0; }
.mnem-ic { font-size:11px; flex-shrink:0; }
.mnem-txt { font-size:12px; color:var(--ctp-subtext1); line-height:1.6; }
.ex-sect { display:flex; flex-direction:column; gap:4px; }
.ex-line { display:flex; gap:5px; align-items:flex-start; }
.ex-dash { color:var(--ctp-overlay0); font-size:11px; flex-shrink:0; padding-top:3px; }
.ex-text { font-size:13px; color:var(--ctp-subtext1); line-height:1.9; }

/* Clickable tokens */
.word-tok { cursor:pointer; border-bottom:1px dashed var(--ctp-overlay1); transition:color .12s,border-color .12s; display:inline-flex; align-items:center; gap:1px; vertical-align:baseline; }
.word-tok:hover { color:var(--ctp-blue); border-bottom-color:var(--ctp-blue); }

/* Easier */
.easier-row { padding:0 10px 4px; flex-shrink:0; }
.easier-btn { width:100%; padding:5px; background:none; border:1px dashed var(--ctp-surface2); border-radius:6px; font-size:10px; color:var(--ctp-overlay0); font-family:var(--font-ui); cursor:pointer; transition:color .15s,border-color .15s; }
.easier-btn:hover { color:var(--ctp-mauve); border-color:var(--ctp-mauve); }
.easier-btn.regen { border-style:solid; border-color:var(--ctp-surface1); color:var(--ctp-subtext0); }
.easier-btn.regen:hover { color:var(--ctp-lavender); border-color:var(--ctp-lavender); }
.easier-loading { display:flex; flex-direction:column; gap:4px; padding:4px 0; }

/* Review */
.rev-btns { display:flex; gap:3px; padding:4px 7px 8px; flex-shrink:0; }
.rb { flex:1; display:flex; flex-direction:column; align-items:center; gap:1px; padding:6px 1px; border:1px solid transparent; border-radius:8px; cursor:pointer; font-family:var(--font-ui); font-size:11px; font-weight:700; transition:opacity .15s,transform .1s; }
.rb:active { transform:scale(.93); }
.ri { font-size:8px; opacity:.6; font-weight:400; }
.rb.again { background:rgba(243,139,168,.1); color:var(--ctp-red);     border-color:rgba(243,139,168,.2); }
.rb.hard  { background:rgba(249,226,175,.1); color:var(--ctp-yellow);  border-color:rgba(249,226,175,.2); }
.rb.good  { background:rgba(166,227,161,.1); color:var(--ctp-green);   border-color:rgba(166,227,161,.2); }
.rb.easy  { background:rgba(180,190,254,.1); color:var(--ctp-lavender);border-color:rgba(180,190,254,.2); }
.rb:hover { opacity:.75; }

/* Word popup */
.word-popup { position:fixed; z-index:500; width:260px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); border-radius:12px; padding:12px; box-shadow:0 12px 40px rgba(0,0,0,.7); display:flex; flex-direction:column; gap:7px; pointer-events:all; }
.wp-shimmer { display:flex; flex-direction:column; gap:8px; }
.wp-header { display:flex; align-items:baseline; gap:7px; flex-wrap:wrap; }
.wp-word { font-size:20px; color:var(--ctp-text); }
.wp-reading { font-size:13px; color:var(--ctp-blue); }
.wp-header-btns { margin-left:auto; display:flex; gap:4px; align-items:center; }
.wp-icon-btn { padding:2px 7px; background:none; border:1px solid var(--ctp-surface2); border-radius:5px; color:var(--ctp-overlay0); font-size:12px; cursor:pointer; transition:color .15s,border-color .15s; }
.wp-icon-btn:hover:not(:disabled) { color:var(--ctp-lavender); border-color:var(--ctp-lavender); }
.wp-icon-btn.active { color:var(--ctp-red); border-color:var(--ctp-red); }
.wp-icon-btn:disabled { opacity:.4; cursor:not-allowed; }
.wp-meaning { font-size:13px; color:var(--ctp-subtext1); line-height:1.65; }
.wp-eng { font-size:11px; color:var(--ctp-overlay1); }
.wp-words { display:flex; flex-wrap:wrap; gap:4px; padding-top:2px; }
.wp-word-chip { padding:2px 8px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface1); border-radius:5px; color:var(--ctp-subtext1); font-size:12px; font-family:var(--font-jp); cursor:pointer; transition:background .15s,color .15s,border-color .15s; }
.wp-word-chip:hover { background:var(--ctp-surface1); color:var(--ctp-blue); border-color:var(--ctp-blue); }
.wp-edit-field { width:100%; background:var(--ctp-base); border:1px solid var(--ctp-mauve); border-radius:6px; color:var(--ctp-text); font-family:var(--font-jp); font-size:12px; padding:6px 8px; resize:none; outline:none; line-height:1.7; }
.wp-edit-eng { width:100%; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:6px; color:var(--ctp-subtext1); font-family:var(--font-ui); font-size:12px; padding:5px 8px; outline:none; }
.wp-edit-eng:focus { border-color:var(--ctp-mauve); }
.wp-edit-actions { display:flex; gap:5px; }
.wp-action-btn { flex:1; padding:6px; border:none; border-radius:6px; font-size:12px; font-family:var(--font-ui); font-weight:600; cursor:pointer; }
.wp-action-btn.apply { background:var(--ctp-surface1); color:var(--ctp-text); }
.wp-action-btn.apply:hover { background:var(--ctp-surface2); }
.wp-add { padding:7px; background:var(--ctp-mauve); border:none; border-radius:7px; color:var(--ctp-crust); font-size:11px; font-family:var(--font-ui); font-weight:700; cursor:pointer; transition:opacity .15s; }
.wp-add:hover:not(:disabled) { opacity:.85; }
.wp-add:disabled { opacity:.4; cursor:not-allowed; }

/* Shared shimmer */
.sk-row { display:flex; align-items:center; gap:8px; }
.sk-word { height:20px; width:55%; border-radius:5px; }
.sk-word.big { height:36px; width:50%; }
.sk-badge { height:16px; width:20%; border-radius:4px; }
.sk-line { height:11px; width:90%; border-radius:4px; }
.sk-line.short { width:60%; }
.sk-line.short2 { width:40%; }
.sk-word,.sk-word.big,.sk-badge,.sk-line { background:linear-gradient(90deg,var(--ctp-surface0) 25%,var(--ctp-surface1) 50%,var(--ctp-surface0) 75%); background-size:200%; animation:shimmer 1.3s infinite; }
@keyframes shimmer { to { background-position:-200% 0; } }

.legend { display:flex; justify-content:space-between; padding:5px 14px; border-top:1px solid var(--ctp-surface0); font-size:9px; color:var(--ctp-overlay0); flex-shrink:0; }
.preserve-3d { transform-style:preserve-3d; }
.backface-hidden { backface-visibility:hidden; -webkit-backface-visibility:hidden; }
.rotate-y-180 { transform:rotateY(180deg); }
.meaning-text, .mnem-txt, .wp-meaning { white-space:pre-line; }
.ex-en { display:block; font-size:.85em; color:var(--ctp-overlay1); }
</style>
