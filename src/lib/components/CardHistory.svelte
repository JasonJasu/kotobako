<script lang="ts">
  // When a card was added and how each review went
  import { api } from '$lib/api';
  import { dayName } from '$lib/dates';
  import { AGAIN, EASY, HARD } from '$lib/srs';

  let { id }: { id: string } = $props();
  let history: any = $state(null);
  let error = $state('');
  $effect(() => { api(`/api/cards/${id}/history`).then((h) => { history = h; }).catch((e) => { error = e.message; }); });

  const remembered = $derived(history?.reviews.filter((r: any) => r.quality > AGAIN).length);
  const answer = (q: number) => (q <= AGAIN ? '✗ Again' : q <= HARD ? '✓ Hard' : q >= EASY ? '✓ Easy' : '✓ Good');
  const time = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
</script>

{#if history}
  <details>
    <summary>History: {history.reviews.length ? `remembered ${remembered} of ${history.reviews.length} time${history.reviews.length === 1 ? '' : 's'}` : 'not studied yet'}</summary>
    <ul>
      {#each history.reviews as r}
        <li><span>{dayName(r.reviewed_at)}, {time(r.reviewed_at)}</span><span class:missed={r.quality <= AGAIN}>{answer(r.quality)}{r.practice ? ' (extra practice)' : ''}</span></li>
      {/each}
      <li><span>{dayName(history.added)}</span><span>Added</span></li>
    </ul>
  </details>
{:else if error}<div class="missed" role="alert">{error}</div>{/if}

<style>
  details { font-size:14px; color:var(--ctp-subtext0); }
  summary { cursor:pointer; padding:4px 0; }
  ul { list-style:none; margin:4px 0 0; padding:0; max-height:200px; overflow-y:auto; }
  li { display:flex; justify-content:space-between; gap:12px; padding:5px 8px 5px 0; border-top:1px solid var(--ctp-surface0); color:var(--ctp-subtext1); }
  .missed { color:var(--ctp-red); }
</style>
