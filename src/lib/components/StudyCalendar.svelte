<script lang="ts">
  // A year of days, darker the more was studied. Choosing a day shows what was done.
  import { tick } from 'svelte';
  import { api } from '#lib/api.ts';

  let { data, deckId }: { data: { day: string; total: number; correct: number }[]; deckId: string } = $props();
  const WEEKS = 53;
  const key = (d: Date) => d.toLocaleDateString('sv');
  const now = new Date();
  const today = key(now);
  // Monday, a year ago
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - (WEEKS - 1) * 7, 12);
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12)).filter((d) => key(d) <= today);
  const months = Array.from({ length: WEEKS }, (_, w) => days[w * 7]).flatMap((d, w, all) =>
    (w === 0 ? all[3].getMonth() === d.getMonth() : d.getMonth() !== all[w - 1].getMonth()) && w < WEEKS - 1 ? [{ w, name: d.toLocaleDateString('en', { month: 'short' }) }] : []);

  const byDay = $derived(new Map(data.map((d) => [d.day, d])));
  const most = $derived(Math.max(4, ...data.map((d) => d.total)));
  const level = (day: string) => Math.ceil(((byDay.get(day)?.total ?? 0) / most) * 4);
  const long = (d: Date) => d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

  let focus = $state(days.length - 1); // the one day reached with Tab; arrow keys move from there
  let chosen: number | null = $state(null);
  let detail: any = $state(null);
  let error = $state('');
  let grid: HTMLElement;
  $effect(() => { grid.parentElement!.scrollLeft = grid.parentElement!.scrollWidth; }); // the latest days, on a phone

  $effect(() => {
    data; // answers may have been added
    const day = chosen === null ? null : key(days[chosen]), deck = deckId;
    if (!day) return;
    let current = true;
    api(`/api/progress/day?day=${day}${deck ? `&deck_id=${deck}` : ''}`).then((d) => { if (current) { detail = d; error = ''; } }).catch((e) => { if (current) error = e.message; });
    return () => { current = false; };
  });
  function choose(i: number) { focus = i; if (chosen !== i) detail = null; chosen = i; }
  async function keydown(e: KeyboardEvent) {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    focus = Math.max(0, Math.min(days.length - 1, focus + step));
    await tick();
    (grid.querySelector('[tabindex="0"]') as HTMLElement)?.focus();
  }
  const missed = $derived((detail?.words ?? []).filter((w: any) => w.misses));
  const remembered = $derived((detail?.words ?? []).filter((w: any) => !w.misses));
  const answers = $derived((detail?.words ?? []).reduce((n: number, w: any) => n + w.answers, 0));
</script>

{#snippet list(title: string, words: any[])}
  {#if words.length}
    <h3>{title}</h3>
    <ul>{#each words as w}<li><span class="jp word">{w.word}</span>{#if w.reading && w.reading !== w.word}{' '}<span class="jp">{w.reading}</span>{/if}{' '}<small>{w.translation ?? ''}{w.misses > 1 ? ` · ${w.misses} times` : ''}{w.first ? ' · new' : ''}</small></li>{/each}</ul>
  {/if}
{/snippet}

<div class="scroll">
  <div class="grid" role="group" aria-label="Study calendar. Use the arrow keys to move between days." bind:this={grid}>
    {#each months as m}<span class="month" style="grid-column:{m.w + 2}" aria-hidden="true">{m.name}</span>{/each}
    {#each [['Mon', 2], ['Wed', 4], ['Fri', 6]] as [name, row]}<span class="weekday" style="grid-row:{row}" aria-hidden="true">{name}</span>{/each}
    {#each days as d, i}
      {const label = $derived(`${long(d)}: ${many(byDay.get(key(d))?.total ?? 0, 'review')}`)}
      <button class="day l{level(key(d))}" style="grid-column:{Math.floor(i / 7) + 2};grid-row:{(i % 7) + 2}" tabindex={focus === i ? 0 : -1}
        aria-pressed={chosen === i} aria-label={label} title={label} onclick={() => choose(i)} onkeydown={keydown}></button>
    {/each}
  </div>
</div>
<div class="legend" aria-hidden="true"><span>Click a day to see what you studied</span><span>Less</span>{#each [0, 1, 2, 3, 4] as l}<i class="day l{l}"></i>{/each}<span>More</span></div>

{#if chosen !== null}
  <div class="detail" aria-live="polite">
    <h3 class="date">{long(days[chosen])}</h3>
    {#if error}<p class="notice bad">{error}</p>
    {:else if detail}
      {#if detail.words.length || detail.searches.length || detail.seconds}
        <p>{[detail.words.length && `${many(detail.words.length, 'word')} studied, ${many(answers, 'answer')}`, detail.seconds && `${detail.seconds < 60 ? 'less than a minute' : `${Math.round(detail.seconds / 60)} min`} in Kotobako`].filter(Boolean).join(' · ')}</p>
        {@render list('Missed', missed)}
        {@render list('Remembered', remembered)}
        {@render list('Looked up', detail.searches)}
      {:else}<p>Nothing recorded this day.</p>{/if}
    {/if}
  </div>
{/if}

<style>
  .scroll { overflow-x:auto; padding:2px 2px 6px; }
  .grid { --cell:11px; display:grid; grid-template-columns:28px repeat(53, var(--cell)); grid-template-rows:18px repeat(7, var(--cell)); gap:2.5px; width:max-content; }
  .month, .weekday { font-size:12px; line-height:1; color:var(--ctp-subtext0); white-space:nowrap; }
  .month { grid-row:1; width:0; }
  .weekday { grid-column:1; align-self:center; }
  .day { width:var(--cell, 11px); height:var(--cell, 11px); padding:0; border:0; border-radius:3px; background:var(--ctp-surface0); }
  button.day { cursor:pointer; }
  .l1 { background:color-mix(in srgb, var(--ctp-blue) 35%, var(--ctp-mantle)); }
  .l2 { background:color-mix(in srgb, var(--ctp-blue) 55%, var(--ctp-mantle)); }
  .l3 { background:color-mix(in srgb, var(--ctp-blue) 77%, var(--ctp-mantle)); }
  .l4 { background:var(--ctp-blue); }
  button.day:hover { box-shadow:0 0 0 1px var(--ctp-overlay2); }
  button.day[aria-pressed=true], button.day:focus-visible { outline:2px solid var(--ctp-text); outline-offset:0; }
  .legend { display:flex; align-items:center; gap:4px; margin-top:4px; font-size:13px; color:var(--ctp-subtext0); }
  .legend span:first-child { margin-right:auto; }
  .detail { margin-top:14px; padding-top:12px; border-top:1px solid var(--ctp-surface0); }
  h3 { margin:12px 0 4px; font-size:14px; font-weight:600; color:var(--ctp-subtext0); }
  .date { margin-top:0; font-size:16px; color:var(--ctp-text); }
  ul { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap:2px 18px; }
  li { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .word { font-size:18px; color:var(--ctp-text); }
  @media (max-width: 768px) { .grid { --cell:18px; gap:3px; } }
</style>
