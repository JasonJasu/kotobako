<script module lang="ts">
  // The board as it was left, so looking something up on another page doesn't lose your place
  type Board = { deckId: string; mode: string; slots: any[]; practice: boolean; practiced: Set<string>; canUndo: boolean; lastSlot: number; selected: number; hints: Record<string, string> };
  let left: Board | null = null;
  let answering: Promise<unknown> = Promise.resolve(); // an answer still being saved when the page closed
</script>

<script lang="ts">
  import { getContext, onMount, untrack } from 'svelte';
  import { api } from '#lib/api.ts';
  import Card from '#lib/components/Card.svelte';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import EditDialog from '#lib/components/EditDialog.svelte';
  import WordPopup from '#lib/components/WordPopup.svelte';
  import { AGAIN, HARD, GOOD, EASY, type Quality } from '#lib/srs.ts';

  const app: any = getContext('app');
  const GAP = 12, PAD = 14;

  // Cards sit in fixed slots, so answering one never moves the others
  type Slot = { card: any; flipped: boolean; leaving: boolean; entering: boolean };
  let boardEl: HTMLElement;
  let grid = $state({ cols: 1, rows: 1, w: 200, h: 300, left: PAD });
  let phone = $state(false); // only one card fits there anyway
  let slots: (Slot | null)[] = $state([]);
  let cardRefs: Record<number, Card> = {};
  let hints: Record<string, string> = $state({});
  let selected = $state(0);
  let loading = $state(true);
  let practice = $state(false);
  let practiced = new Set<string>();
  let canUndo = $state(false);
  let lastSlot = 0;
  let message = $state('');
  let discovering = $state(false);
  let popup: { word: string; lang: string; place: string } | null = $state(null);
  let editing: any = $state(null); // the card in the edit window
  let editNote = $state(false); // opened to write a note
  const mode = $derived(app.settings.mode);
  const MODES = [['flip', 'Word → meaning'], ['reverse', 'Meaning → word'], ['cloze', 'Fill in the blank'], ['type', 'Type the answer'], ['listen', 'Listening']];
  async function setMode(value: string) {
    try { await app.saveSettings({ mode: value }); await restart(); } catch (e: any) { message = e.message; }
  }

  const stats = $derived(app.stats);
  const goal = $derived(app.settings.daily_goal);
  const empty = $derived(!loading && slots.every((s) => s === null));

  function measure() {
    const W = boardEl.clientWidth, H = boardEl.clientHeight;
    phone = W < 600;
    const single = phone || app.settings.one_card;
    const cols = single ? 1 : Math.max(1, Math.min(5, Math.floor((W - PAD * 2 + GAP) / (230 + GAP))));
    const rows = single ? 1 : Math.max(1, Math.min(4, Math.floor((H - PAD * 2 + GAP) / (290 + GAP))));
    const w = Math.min(single && !phone ? 560 : Infinity, Math.floor((W - PAD * 2 - GAP * (cols - 1)) / cols));
    grid = { cols, rows, w, left: Math.max(PAD, Math.floor((W - w * cols - GAP * (cols - 1)) / 2)), h: Math.min(single ? 560 : Infinity, Math.floor((H - PAD * 2 - GAP * (rows - 1)) / rows)) };
    const n = cols * rows;
    if (n !== slots.length) {
      // Keep the cards already on the board when the window is resized
      const cards = slots.filter((s) => s !== null).slice(0, n);
      slots = [...cards, ...Array(n - cards.length).fill(null)];
      selected = Math.min(selected, n - 1);
      if (!loading) refill();
    }
  }
  const position = (i: number) =>
    `left:${grid.left + (i % grid.cols) * (grid.w + GAP)}px;top:${PAD + Math.floor(i / grid.cols) * (grid.h + GAP)}px;width:${grid.w}px;height:${grid.h}px`;

  const put = (i: number, card: any) => {
    slots[i] = { card, flipped: false, leaving: false, entering: true };
    setTimeout(() => { if (slots[i]) slots[i]!.entering = false; }, 420);
  };

  // Fills empty slots. Runs one at a time so two answers in a row can't fetch the same card.
  let refilling: Promise<void> = Promise.resolve();
  function refill() {
    refilling = refilling.then(async () => {
      const deckId = app.deckId;
      if (!deckId || !slots.includes(null)) return;
      const cards = await api<any[]>(`/api/cards?deck_id=${deckId}&queue=${practice ? 'practice' : 'due'}&limit=${practice ? 200 : 60}&mode=${mode}`);
      if (deckId !== app.deckId) return;
      const shown = new Set(slots.map((s) => s?.card.id));
      const next = cards.filter((c) => !shown.has(c.id) && !(practice && practiced.has(c.id)));
      slots.forEach((s, i) => { if (s === null && next.length) put(i, next.shift()); });
    }).catch((e) => { message = e.message; });
    return refilling;
  }

  async function restart() {
    loading = true; message = ''; popup = null; canUndo = false;
    practiced = new Set();
    slots = slots.map(() => null);
    app.loadStats();
    await refill();
    loading = false;
  }

  // Brings the cards on the board up to date. Ones deleted, moved or answered elsewhere leave it.
  async function refresh() {
    const ids = slots.flatMap((s) => (s ? [s.card.id] : []));
    if (!ids.length) return;
    const deckId = app.deckId;
    const cards = await api<any[]>(`/api/cards?ids=${ids.join(',')}&mode=${mode}`);
    if (deckId !== app.deckId) return;
    const schedule = (c: any) => [c.deck_id, c.due_date, c.repetitions, c.last_quality, c.learning].join();
    slots.forEach((s, i) => {
      if (!s || !ids.includes(s.card.id)) return;
      const now = cards.find((c) => c.id === s.card.id);
      if (now && schedule(now) === schedule(s.card)) s.card = now;
      else if (!s.leaving) slots[i] = null;
    });
  }

  async function restore(board: Board) {
    loading = true;
    ({ practice, practiced, canUndo, lastSlot, hints } = board);
    const back = board.slots.length === slots.length ? board.slots : board.slots.filter((s) => s !== null);
    slots = slots.map((_, i) => back[i] ?? null);
    selected = Math.min(board.selected, slots.length - 1);
    await answering;
    await refresh().catch((e) => { message = e.message; });
    loading = false;
    await refill();
  }
  function remember() {
    if (loading || !loadedDeck) return;
    const now = $state.snapshot(slots) as (Slot | null)[];
    for (const s of now) if (s?.leaving) { canUndo = true; if (practice) practiced.add(s.card.id); }
    left = { deckId: loadedDeck, mode, practice, practiced, canUndo, lastSlot, selected, hints: $state.snapshot(hints),
      slots: now.map((s) => (s && !s.leaving ? { ...s, entering: false } : null)) };
  }

  async function review(i: number, quality: Quality) {
    const slot = slots[i];
    if (!slot || slot.leaving) return;
    const { card } = slot;
    slot.leaving = true; message = '';
    try {
      const saved = api(`/api/cards/${card.id}?action=review`, 'POST', { quality, practice, mode });
      answering = saved.catch(() => {});
      const [res] = await Promise.all([
        saved,
        new Promise((r) => setTimeout(r, 300))
      ]);
      if (practice) practiced.add(card.id);
      lastSlot = i; canUndo = true;
      slots[i] = null;
      if (res.struggling) showHint(card.id);
      await Promise.all([refill(), app.loadStats()]);
    } catch (e: any) {
      // The answer wasn't saved, so the card stays
      slot.leaving = false; message = e.message;
    }
  }

  async function undo() {
    if (!canUndo) return;
    try {
      const { card } = await api('/api/undo', 'POST', { deck_id: app.deckId });
      practiced.delete(card.id);
      const at = slots.findIndex((s) => s?.card.id === card.id);
      const i = at >= 0 ? at : Math.min(lastSlot, slots.length - 1);
      put(i, card);
      selected = i; message = `Took back ${card.word}`;
      app.loadStats();
    } catch (e: any) { canUndo = false; message = e.message; }
  }

  async function showHint(id: string) {
    const { hint } = await api(`/api/cards/${id}?action=hint`, 'POST').catch(() => ({ hint: null }));
    if (hint) hints[id] = hint;
  }

  async function discover() {
    discovering = true; message = '';
    try {
      const card = await api('/api/discovery', 'POST', { deck_id: app.deckId });
      const free = slots.indexOf(null);
      put(free >= 0 ? free : slots.length - 1, card);
      app.loadStats();
    } catch (e: any) { message = e.message; }
    discovering = false;
  }

  async function moreNew() {
    await api('/api/more-new', 'POST', { deck_id: app.deckId, count: 5 }).catch((e) => { message = e.message; });
    await Promise.all([refill(), app.loadStats()]);
  }
  function setPractice(on: boolean) { practice = on; restart(); }

  function lookUp(e: MouseEvent, word: string, lang: string) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // Under the word, or above it where there is more room
    const below = innerHeight - r.bottom, up = below < 320 && r.top > below;
    const side = up ? `bottom:${innerHeight - r.top + 6}px` : `top:${r.bottom + 6}px`;
    popup = { word, lang, place: `left:${Math.max(8, Math.min(r.left, innerWidth - 310))}px;${side};max-height:min(60vh, ${(up ? r.top : below) - 14}px)` };
  }

  function keydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (editing || e.ctrlKey || e.metaKey || e.altKey || target.closest('input, textarea, select')) return;
    if ((e.key === ' ' || e.key === 'Enter') && target.closest('button, a')) return;
    const slot = slots[selected];
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: grid.cols, ArrowUp: -grid.cols }[e.key];
    const grade = ([AGAIN, HARD, GOOD, EASY] as Quality[])[Number(e.key) - 1];
    if (step) selected = Math.max(0, Math.min(slots.length - 1, selected + step));
    else if ((e.key === ' ' || e.key === 'Enter') && slot) slot.flipped = !slot.flipped;
    else if (grade && slot?.flipped) review(selected, grade);
    else if (e.key === 'u') undo();
    else if (e.key === 'p' && slot) cardRefs[selected]?.play();
    else return;
    e.preventDefault();
  }

  $effect(() => { app.settings.one_card; untrack(measure); });
  const setOne = (one_card: boolean) => app.saveSettings({ one_card }).catch((e: any) => { message = e.message; });

  onMount(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(boardEl);
    measure();
    // Missed cards become due again after a few minutes
    const timer = setInterval(() => { if (!loading && !document.hidden) refill(); }, 60_000);
    return () => { ro.disconnect(); clearInterval(timer); remember(); };
  });

  let loadedDeck = '';
  $effect(() => {
    app.refresh; // cards were added or removed
    const deckId = app.deckId;
    if (!deckId || !app.settingsLoaded) return; // the study mode decides what to load
    untrack(() => {
      if (deckId !== loadedDeck) {
        loadedDeck = deckId;
        const board = left;
        left = null;
        if (board && board.deckId === deckId && board.mode === mode) restore(board);
        else { practice = false; restart(); }
      }
      else if (!loading) refill();
    });
  });
  $effect(() => {
    // Take deleted cards off the board
    const id = app.deletedCard;
    if (id) untrack(() => slots.forEach((s, i) => { if (s?.card.id === id) slots[i] = null; }));
  });
</script>

<svelte:window onkeydown={keydown} />

{#if popup}
  <WordPopup {...popup} deckId={app.deckId} furigana={app.settings.furigana} explain={app.settings.explanations} onclose={() => popup = null} onsaved={() => { popup = null; app.bump(); app.loadStats(); }} />
{/if}
{#if editing}
  {#key editing.id}<EditDialog card={editing} note={editNote} onclose={() => editing = null} onsaved={() => refresh().catch((e) => { message = e.message; })} />{/key}
{/if}

<div class="page">
  <div class="toolbar">
    <div class="tl">
      <DeckPicker label="Deck to study" />
      {#if practice}<span class="stat-pill ok">Extra practice, doesn't change your schedule</span>
      {:else}<span class="stat-pill due">{stats.due} due{#if stats.minutes}<span title="Based on your own pace over the last month">, about {stats.minutes < 60 ? `${stats.minutes} min` : `${Math.floor(stats.minutes / 60)} h ${stats.minutes % 60} min`}</span>{/if}</span>{/if}
      {#if goal}<span class={['stat-pill goal', { ok: stats.goalDone >= goal }]} style="--done:{Math.min(100, (stats.goalDone / goal) * 100)}%" title="Your daily goal, counting every deck">{stats.goalDone >= goal ? `✓ Goal met, ${stats.goalDone} today` : `${stats.goalDone} of ${goal} today`}</span>
      {:else if stats.reviewedToday > 0}<span class="stat-pill ok">✓ {stats.reviewedToday} today</span>{/if}
      {#if stats.total > 0}<span class="learned" title="Remembered at least 3 times in a row">{stats.learned} of {stats.total} learned</span>{/if}
    </div>
    <div class="tl">
      <select class="disc-btn" aria-label="How to study" value={mode} onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.blur(); setMode(v); }}>
        {#each MODES as [value, label]}<option {value}>{label}</option>{/each}
      </select>
      {#if !phone}<button class="disc-btn" onclick={() => setOne(!app.settings.one_card)}>{app.settings.one_card ? 'Show the board' : 'One card at a time'}</button>{/if}
      {#if message}<button class="disc-err" onclick={() => message = ''}>{message} ✕</button>{/if}
      <button class="disc-btn" onclick={undo} disabled={!canUndo} title="Take back the last answer (U)">↶ Undo</button>
      {#if practice}<button class="disc-btn" onclick={() => setPractice(false)}>Stop practice</button>
      {:else if !app.preview}<button class="disc-btn" onclick={discover} disabled={discovering || !app.deckId}>{#if discovering}<span class="spin">✦</span> …{:else}✦ Discover{/if}</button>{/if}
    </div>
  </div>

  <div class="board" bind:this={boardEl}>
    {#if loading}
      {#each slots as _, i}
        <div class="cell sk-cell" style={position(i)}><div class="sk-word big"></div><div class="sk-line"></div><div class="sk-line short"></div></div>
      {/each}
    {:else if empty}
      <div class="done">
        <div class="done-mark jp">{stats.total ? '完' : '始'}</div>
        {#if !stats.total && app.isNew}
          <p>Welcome to Kotobako! First, get a dictionary for the language you want to learn.</p>
          <div class="done-btns"><a class="disc-btn" href="/dictionary#dictionaries">Choose a dictionary</a></div>
        {:else if !stats.total}
          <p>This deck is empty. Look up a word in the <a href="/dictionary">dictionary</a> and save it, or import words and make a ready-made deck under <a href="/decks">Decks</a>.</p>
        {:else}
          <p>{practice ? 'You practised every card.' : 'All done for now.'}{#if stats.reviewedToday}{' '}You reviewed {stats.reviewedToday} card{stats.reviewedToday === 1 ? '' : 's'} today.{/if}
            {#if goal}<br>{stats.goalDone >= goal ? `You reached your daily goal of ${goal}.` : `${goal - stats.goalDone} more to reach your daily goal of ${goal}.`}{/if}</p>
          <div class="done-btns">
            {#if stats.newWaiting > 0 && !practice}<button class="disc-btn" onclick={moreNew}>Learn {Math.min(5, stats.newWaiting)} more new ({stats.newWaiting} waiting)</button>{/if}
            {#if stats.studied > 0}<button class="disc-btn" onclick={() => setPractice(true)}>{practice ? 'Practice again' : 'Extra practice'}</button>{/if}
            {#if practice}<button class="disc-btn" onclick={() => setPractice(false)}>Back to reviews</button>{/if}
          </div>
        {/if}
      </div>
    {:else}
      {#each slots as slot, i (i)}
        <div class={['cell', { 'cell-out': slot?.leaving, 'cell-in': slot?.entering }]} style={position(i)} role="presentation" onpointerdown={() => selected = i} onfocusin={() => selected = i}>
          {#if slot}
            {#key slot.card.id}
              <Card bind:this={cardRefs[i]} card={slot.card} height={grid.h} {mode} bind:flipped={slot.flipped} active={selected === i} marked={selected === i && slots.length > 1}
                showReading={app.settings.show_reading} furigana={app.settings.furigana} explain={app.settings.explanations} {practice} hint={hints[slot.card.id]}
                onreview={(q) => review(i, q)} onhint={() => showHint(slot.card.id)} onedit={(note) => { popup = null; editNote = note; editing = slot.card; }} onlookup={(e, w) => lookUp(e, w, slot.card.language)} />
            {/key}
          {/if}
        </div>
      {/each}
    {/if}
  </div>

  <div class="legend">
    <span class="touch">← Again · swipe · Good →</span>
    <span class="keys"><kbd>←↑↓→</kbd> choose · <kbd>space</kbd> flip · <kbd>1</kbd>–<kbd>4</kbd> grade · <kbd>U</kbd> undo · <kbd>P</kbd> play</span>
  </div>
</div>

<style>
.page { display:flex; flex-direction:column; height:100%; overflow:hidden; background:var(--ctp-base); }
.toolbar { display:flex; align-items:center; justify-content:space-between; padding:8px 14px; border-bottom:1px solid var(--ctp-surface0); flex-shrink:0; gap:10px; }
.tl { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
.stat-pill { font-size:13px; padding:2px 10px; border-radius:20px; }
.learned { font-size:13px; color:var(--ctp-subtext0); }
.stat-pill.due { background:rgba(243,139,168,.12); color:var(--ctp-red); border:1px solid rgba(243,139,168,.2); }
.stat-pill.ok  { background:rgba(166,227,161,.1);  color:var(--ctp-green); border:1px solid rgba(166,227,161,.2); }
.stat-pill.goal:not(.ok) { color:var(--ctp-text); border:1px solid var(--ctp-surface2); background:linear-gradient(90deg, var(--ctp-surface1) var(--done), transparent var(--done)); }
.disc-btn { display:flex; align-items:center; gap:4px; padding:8px 12px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); font-size:14px; font-family:var(--font-ui); cursor:pointer; transition:all .15s; }
.disc-btn:hover:not(:disabled) { background:var(--ctp-surface1); border-color:var(--ctp-lavender); }
.disc-btn:disabled { opacity:.4; cursor:not-allowed; }
.spin { display:inline-block; animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.board { flex:1; position:relative; overflow:hidden; }
.cell {
  position:absolute;
  transition:opacity .32s ease, transform .32s ease;
}
.cell-out { opacity:0; transform:scale(.94); pointer-events:none; }
.cell-in  { animation:fade-in .38s cubic-bezier(0.23,1,0.32,1) both; }
@keyframes fade-in { from { opacity:0; transform:scale(.96); } }
.sk-cell { border-radius:12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); padding:14px; display:flex; flex-direction:column; gap:10px; }
.sk-word { height:20px; width:55%; border-radius:5px; }
.sk-word.big { height:36px; width:50%; }
.sk-line { height:11px; width:90%; border-radius:4px; }
.sk-line.short { width:60%; }
.sk-word, .sk-word.big, .sk-line { background:linear-gradient(90deg,var(--ctp-surface0) 25%,var(--ctp-surface1) 50%,var(--ctp-surface0) 75%); background-size:200%; animation:shimmer 1.3s infinite; }
@keyframes shimmer { to { background-position:-200% 0; } }
.legend { display:flex; justify-content:space-between; padding:5px 14px; border-top:1px solid var(--ctp-surface0); color:var(--ctp-subtext0); flex-shrink:0; }
.disc-err { background:none; border:none; font-family:var(--font-ui); font-size:14px; color:var(--ctp-peach); cursor:pointer; }
.done { height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:20px; text-align:center; color:var(--ctp-subtext1); font-size:16px; line-height:1.6; }
.done p a { color:var(--ctp-blue); }
a.disc-btn { text-decoration:none; }
.done-mark { font-size:64px; color:var(--ctp-mauve); line-height:1; }
.done-btns { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; }
.legend { justify-content:center; font-size:13px; }
.legend kbd { background:var(--ctp-surface0); border-radius:3px; padding:0 4px; font-family:var(--font-ui); }
.touch { display:none; }
@media (max-width: 768px) {
  .toolbar { flex-wrap:wrap; gap:7px; }
  .tl { gap:6px; }
  .learned { display:none; }
  .disc-btn { padding:8px; }
  select.disc-btn { max-width:150px; }
  .touch { display:inline; }
  .keys { display:none; }
}
</style>
