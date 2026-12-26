<script lang="ts">
  import { getContext, onMount, untrack } from 'svelte';
  import { api } from '#lib/api.ts';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import { language } from '#lib/languages/index.ts';
  import { bestTime, FEWEST, gloss, PENALTY, pickRound, saveBest, score } from '#lib/match.ts';
  import { shuffle } from '#lib/shuffle.ts';

  const app: any = getContext('app');
  let cards: any[] = $state([]);
  let round: any[] = $state([]);
  let meanings: any[] = $state([]);
  let loading = $state(true);
  let error = $state('');
  let chosen: { side: 'word' | 'meaning'; id: string } | null = $state(null);
  let matched: string[] = $state([]);
  let clash: string[] = $state([]); // the word and the meaning of a wrong pair
  let missed: string[] = $state([]); // cards that were part of one
  let wrong = $state(0);
  let started = $state(0); // the clock runs from the first choice
  let now = $state(0);
  let result: { seconds: number; best: number | null; record: boolean } | null = $state(null);
  let clashTimer: ReturnType<typeof setTimeout> | undefined;
  const elapsed = $derived.by(() => result?.seconds ?? (started ? score(Math.max(0, now - started), wrong) : 0));
  const lang = $derived(language(app.deck?.language));

  function deal() {
    clearTimeout(clashTimer);
    round = pickRound(cards);
    meanings = shuffle([...round]);
    chosen = null; matched = []; clash = []; missed = []; wrong = 0; started = 0; result = null;
  }

  function choose(side: 'word' | 'meaning', id: string) {
    if (matched.includes(id) || result) return;
    clearTimeout(clashTimer);
    clash = [];
    now = performance.now();
    if (!started) started = now;
    if (!chosen || chosen.side === side) { chosen = chosen?.id === id ? null : { side, id }; return; }
    const other = chosen.id;
    chosen = null;
    if (other === id) {
      matched.push(id);
      if (matched.length === round.length) finish();
      return;
    }
    wrong++;
    const word = side === 'word' ? id : other;
    clash = [`word ${word}`, `meaning ${side === 'word' ? other : id}`];
    for (const c of [id, other]) if (!missed.includes(c)) missed.push(c);
    clashTimer = setTimeout(() => { clash = []; }, 600);
  }

  function finish() {
    const seconds = score(now - started, wrong), best = bestTime(app.deckId, round.length);
    const record = best === null || seconds < best;
    if (record) saveBest(app.deckId, round.length, seconds);
    result = { seconds, best, record };
  }

  $effect(() => {
    app.refresh; // cards were added or removed
    const id = app.deckId;
    if (!id) return;
    untrack(() => { loading = true; error = ''; });
    api(`/api/cards?deck_id=${id}`)
      .then((c) => { if (id === app.deckId) { cards = c; deal(); } })
      .catch((e) => { if (id === app.deckId) error = e.message; })
      .finally(() => { if (id === app.deckId) loading = false; });
  });
  onMount(() => {
    const timer = setInterval(() => { if (started && !result) now = performance.now(); }, 100);
    return () => { clearInterval(timer); clearTimeout(clashTimer); };
  });
  const look = (side: string, id: string) => ({
    chosen: chosen?.side === side && chosen.id === id, matched: matched.includes(id), wrong: clash.includes(`${side} ${id}`)
  });
</script>

<div class="panel-page">
  <div class="title"><h1>Match</h1><DeckPicker label="Deck to play" /></div>
  <p class="about">Pair each word with its meaning. A wrong pair adds {PENALTY} seconds. This is only a game: your study schedule stays as it is.</p>
  {#if error}<p class="notice bad" role="alert">{error}</p>
  {:else if loading}<p role="status">Dealing…</p>
  {:else if round.length < FEWEST}
    <section><p>A round needs at least {FEWEST} cards with different meanings. Save some words from the <a href="/dictionary">dictionary</a>{#if !app.preview}, or make a ready-made deck under <a href="/decks">Decks</a>{/if}.</p></section>
  {:else}
    <div class="score">
      <span class="clock" role="timer">{elapsed.toFixed(1)} s</span>
      <span>{matched.length} of {round.length} paired</span>
      {#if wrong}<span class="bad">{wrong} wrong</span>{/if}
      <button class="btn" onclick={deal}>New round</button>
    </div>
    {#if result}
      <section class="result" role="status">
        <h2>{result.seconds.toFixed(1)} seconds{wrong ? `, with ${wrong} wrong` : ', without a mistake'}</h2>
        <p>{#if result.record}{result.best ? `Your best yet, before it was ${result.best.toFixed(1)}.` : 'Your first time on this deck. Can you beat it?'}{:else}Your best is {result.best?.toFixed(1)}.{/if}</p>
        {#if missed.length}
          <h2 class="again">Worth another look</h2>
          {#each round.filter((c) => missed.includes(c.id)) as c (c.id)}
            <div class="row"><span><a class="jp" href="/dictionary?q={encodeURIComponent(c.word)}">{c.word}</a> {#if c.reading && c.reading !== c.word}<small class="jp">{c.reading}</small>{/if}</span><span>{gloss(c)}</span></div>
          {/each}
        {/if}
        <div class="actions"><button class="btn primary" onclick={deal}>Play again</button></div>
      </section>
    {:else}
      <div class="columns">
        <div class="column" role="group" aria-label="Words">
          {#each round as c (c.id)}
            <button class={['tile', 'jp', look('word', c.id)]} lang={lang.code} aria-pressed={chosen?.side === 'word' && chosen.id === c.id} disabled={matched.includes(c.id)} onclick={() => choose('word', c.id)}>
              <span>{c.word}</span>{#if app.settings.show_reading && c.reading && c.reading !== c.word}<small>{c.reading}</small>{/if}
            </button>
          {/each}
        </div>
        <div class="column" role="group" aria-label="Meanings">
          {#each meanings as c (c.id)}
            <button class={['tile', look('meaning', c.id)]} title={gloss(c)} aria-pressed={chosen?.side === 'meaning' && chosen.id === c.id} disabled={matched.includes(c.id)} onclick={() => choose('meaning', c.id)}><span class="gloss">{gloss(c)}</span></button>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 14px; margin-bottom:8px; }
  .title h1 { margin:0; }
  .about { margin-bottom:14px; }
  a { color:var(--ctp-blue); }
  .score { display:flex; align-items:center; flex-wrap:wrap; gap:6px 16px; margin-bottom:14px; }
  .score .btn { margin-left:auto; }
  .clock { min-width:84px; font-size:24px; font-weight:600; color:var(--ctp-text); font-variant-numeric:tabular-nums; }
  .bad { color:var(--ctp-red); }
  .columns { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .column { display:grid; grid-auto-rows:1fr; gap:10px; min-width:0; }
  .tile { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:72px; min-width:0; padding:8px 12px; background:var(--ctp-mantle); border:2px solid var(--ctp-surface0); border-radius:12px; color:var(--ctp-text); font:15px/1.35 var(--font-ui); overflow-wrap:anywhere; cursor:pointer; transition:opacity .2s, border-color .15s; }
  .tile.jp { font-family:var(--font-jp); font-size:24px; }
  .tile:hover:not(:disabled) { border-color:var(--ctp-surface2); }
  .tile.chosen, .tile.chosen:hover { border-color:var(--ctp-mauve); background:var(--ctp-surface0); }
  .tile.wrong, .tile.wrong:hover { border-color:var(--ctp-red); animation:shake .3s; }
  .tile.matched { border-color:var(--ctp-green); opacity:.35; cursor:default; }
  .gloss { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; line-clamp:3; overflow:hidden; }
  .again { margin-top:14px; }
  .result a.jp { font-size:20px; }
  @keyframes shake { 25% { transform:translateX(-5px); } 75% { transform:translateX(5px); } }
  @media (prefers-reduced-motion: reduce) { .tile.wrong { animation:none; } }
  @media (max-width: 768px) { .tile { min-height:64px; padding:6px 8px; } .tile.jp { font-size:20px; } }
</style>
