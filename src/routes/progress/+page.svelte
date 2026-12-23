<script lang="ts">
  import { getContext } from 'svelte';
  import { api } from '$lib/api';
  import DeckPicker from '$lib/components/DeckPicker.svelte';
  import StudyCalendar from '$lib/components/StudyCalendar.svelte';
  import BarChart from '$lib/components/BarChart.svelte';

  const app: any = getContext('app');
  let everything = $state(false);
  let data: any = $state(null);
  let error = $state('');

  $effect(() => {
    if (!app.deckId) return;
    const id = everything ? '' : app.deckId;
    api(`/api/progress${id ? `?deck_id=${id}` : ''}`).then((d) => { data = d; error = ''; }).catch((e) => { error = e.message; });
  });
  const history = $derived((data?.history ?? []).map((d: any) => ({ ...d, note: `${Math.round((d.correct / d.total) * 100)}% correct` })));
</script>

<div class="panel-page">
  <div class="top"><h1>Progress</h1>{#if !everything}<DeckPicker />{/if}</div>
  <div class="actions scope">
    <button class="btn" class:primary={!everything} aria-pressed={!everything} onclick={() => everything = false}>One deck</button>
    <button class="btn" class:primary={everything} aria-pressed={everything} onclick={() => everything = true}>All decks</button>
  </div>
  {#if error}<p class="notice bad">{error}</p>{/if}
  {#if data}
    <div class="tiles">
      <div><strong>{data.streak}</strong><span>day streak</span></div>
      <div><strong>{data.accuracy === null ? '–' : `${data.accuracy}%`}</strong><span>remembered, last 30 days</span></div>
      <div><strong>{data.learned}</strong><span>words learned</span></div>
      <div><strong>{data.started}<small> / {data.total}</small></strong><span>cards started</span></div>
    </div>
    <section><h2>Study calendar</h2><StudyCalendar data={data.calendar} deckId={everything ? '' : app.deckId} /></section>
    <section><h2>Reviews in the last 30 days</h2><BarChart data={history} unit="reviews" /></section>
    <section><h2>Coming up in the next 14 days</h2><BarChart data={data.upcoming} unit="cards due" /></section>
    {#if data.levels.length}
      <section>
        <h2>JLPT words learned</h2>
        {#each data.levels as l}
          <div class="level"><span>N{l.level}</span>
            <div class="track"><div style="width:{(l.learned / l.total) * 100}%"></div></div>
            <span>{l.learned} of {l.total}</span></div>
        {/each}
        <p><small>Includes words you marked as known. The JLPT publishes no official lists, so these are estimates.</small></p>
      </section>
    {/if}
    <section>
      <h2>Hardest words</h2>
      {#each data.hardest as w (w.id)}
        <div class="row"><span><span class="jp word">{w.word}</span> <span class="jp">{w.reading && w.reading !== w.word ? w.reading : ''}</span> <small>{w.translation ?? ''}</small></span><span>missed {w.misses} times</span></div>
      {:else}<p>Words you miss more than once will appear here.</p>{/each}
    </section>
  {/if}
</div>

<style>
  .top { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 14px; margin-bottom:16px; }
  .top h1 { margin:0; }
  .scope { margin:0 0 14px; }
  .tiles { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:14px; }
  .tiles div { background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:12px; padding:14px 16px; display:flex; flex-direction:column; }
  .tiles strong { font-size:28px; font-weight:600; color:var(--ctp-text); line-height:1.2; }
  .tiles strong small { font-size:15px; font-weight:400; }
  .tiles span { font-size:14px; color:var(--ctp-subtext0); }
  .level { display:grid; grid-template-columns:28px 1fr 96px; align-items:center; gap:10px; padding:5px 0; font-size:14px; }
  .level span:last-child { text-align:right; }
  .track { height:8px; border-radius:4px; background:var(--ctp-surface0); overflow:hidden; }
  .track div { height:100%; border-radius:4px; background:var(--ctp-blue); }
  .word { font-size:18px; color:var(--ctp-text); }
</style>
