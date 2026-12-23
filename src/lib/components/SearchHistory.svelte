<script lang="ts">
  import { api } from '#lib/api.ts';
  import { clock, dayName, daysAgo } from '#lib/dates.ts';

  let { language, address, version, onchange }: { language: string; address: (word: string, id?: number) => string; version: number; onchange: () => void } = $props();
  const PAGE = 100;
  const PERIODS = [['all', 'All time'], ['0', 'Today'], ['6', 'Last 7 days'], ['29', 'Last 30 days']];
  let found = $state<{ total: number; searches: any[]; any: boolean } | null>(null);
  let period = $state('all');
  let unsaved = $state(false); // only words without a card
  let limit = $state(PAGE);
  let error = $state('');
  let request = 0;

  const since = () => (period === 'all' ? '' : `&since=${daysAgo(Number(period))}`);
  async function load() {
    const mine = ++request;
    error = '';
    try {
      const f = await api(`/api/searches?language=${encodeURIComponent(language)}&limit=${limit}${unsaved ? '&unsaved=1' : ''}${since()}`);
      if (mine === request) found = f;
    } catch (e: any) { if (mine === request) error = e.message; }
  }
  $effect(() => { version; load(); });

  const days = $derived([...Map.groupBy<string, any>(found?.searches ?? [], (s) => dayName(s.searched_at))]);

  async function remove(query: string) {
    try { await api(`/api/searches?${query}`, 'DELETE'); onchange(); } catch (e: any) { error = e.message; }
  }
  function clear() {
    const which = { all: 'all your', 0: "today's", 6: 'the last 7 days of', 29: 'the last 30 days of' }[period];
    if (confirm(`Clear ${which} ${language} searches? Your cards aren't affected.`)) remove(`language=${encodeURIComponent(language)}${since()}`);
  }
</script>

{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
{#if found?.any}
  <div class="title">
    <h2>Search history</h2>
    <div class="actions">
      <select class="btn" aria-label="Time period" bind:value={period} onchange={() => limit = PAGE}>{#each PERIODS as [value, label]}<option {value}>{label}</option>{/each}</select>
      <button class={['btn', { primary: unsaved }]} aria-pressed={unsaved} onclick={() => { unsaved = !unsaved; limit = PAGE; }}>Not saved yet</button>
      <button class="btn" disabled={!found.total} onclick={clear}>Clear</button>
    </div>
  </div>
  {#each days as [day, searches] (day)}
    <h3>{day}</h3>
    <ul>
      {#each searches as s (s.id)}
        <li>
          <time datetime={new Date(s.searched_at * 1000).toISOString()}>{clock(s.searched_at)}</time>
          <a href={address(s.word, s.entry_id ?? undefined)}>
            <span class="jp word">{s.word}</span>{#if s.reading && s.reading !== s.word}<span class="jp reading">{s.reading}</span>{/if}
            <span class="gloss">{s.translation}</span>
            {#if s.days > 1 || s.has_card}<span class="facts">{#if s.days > 1}<span class={{ often: !s.has_card }}>looked up on {s.days} days</span>{/if}{s.days > 1 && s.has_card ? ' · ' : ''}{s.has_card ? '✓ Card' : ''}</span>{/if}
          </a>
          <button class="btn" aria-label="Remove {s.word} from the search history" title="Remove from the history" onclick={() => remove(`id=${s.id}`)}>✕</button>
        </li>
      {/each}
    </ul>
  {:else}<p class="none">{unsaved ? 'No unsaved words in this period.' : 'No searches in this period.'}</p>{/each}
  {#if found.total > found.searches.length}<button class="btn" onclick={() => limit += PAGE}>Show older searches</button>{/if}
{/if}

<style>
  .title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; margin:24px 0 8px; }
  h2 { margin:0 !important; font-size:18px; }
  h3 { margin:16px 0 6px; font-size:14px; font-weight:600; color:var(--ctp-subtext0); }
  .title .actions { margin:0; }
  ul { list-style:none; margin:0 0 10px; padding:0; border:1px solid var(--ctp-surface0); border-radius:12px; background:var(--ctp-mantle); overflow:hidden; }
  li { display:flex; align-items:center; gap:4px; padding:0 10px 0 14px; }
  li + li { border-top:1px solid var(--ctp-surface0); }
  li:hover { background:var(--ctp-surface0); }
  time { flex-shrink:0; min-width:48px; font-size:13px; font-variant-numeric:tabular-nums; color:var(--ctp-subtext0); }
  a { flex:1; min-width:0; display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 10px; padding:9px 4px; color:var(--ctp-subtext1); text-decoration:none; }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { font-size:15px; color:var(--ctp-blue); }
  .gloss { flex:1 1 160px; min-width:0; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .facts { font-size:13px; color:var(--ctp-subtext0); }
  .often { color:var(--ctp-peach); }
  .none { font-size:14px; color:var(--ctp-subtext0); }
  @media (max-width: 768px) { .gloss, .facts { flex-basis:100%; } }
</style>
