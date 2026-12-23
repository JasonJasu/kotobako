<script lang="ts">
  import { api } from '$lib/api';
  import { dayName } from '$lib/dates';

  let { language, address }: { language: string; address: (word: string, id?: number) => string } = $props();
  const FEW = 30;
  let searches: any[] = $state([]);
  let unsaved = $state(false); // only words without a card
  let all = $state(false);
  let error = $state('');

  $effect(() => {
    const wanted = language;
    api(`/api/searches?language=${encodeURIComponent(wanted)}`).then((s) => { if (wanted === language) searches = s; }).catch((e) => { error = e.message; });
  });
  const listed = $derived(unsaved ? searches.filter((s) => !s.has_card) : searches);

  async function forget(s?: any) {
    if (!s && !confirm(`Clear all recent ${language} searches? Your cards aren't affected.`)) return;
    error = '';
    try {
      await api(`/api/searches?language=${encodeURIComponent(language)}${s ? `&word=${encodeURIComponent(s.word)}&reading=${encodeURIComponent(s.reading)}` : ''}`, 'DELETE');
      searches = s ? searches.filter((x) => x !== s) : [];
    } catch (e: any) { error = e.message; }
  }
</script>

{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
{#if searches.length}
  <div class="title">
    <h2>Recent searches</h2>
    <div class="actions">
      <button class="btn" class:primary={!unsaved} aria-pressed={!unsaved} onclick={() => unsaved = false}>All</button>
      <button class="btn" class:primary={unsaved} aria-pressed={unsaved} onclick={() => unsaved = true}>Not saved yet</button>
      <button class="btn" onclick={() => forget()}>Clear</button>
    </div>
  </div>
  <ul>
    {#each all ? listed : listed.slice(0, FEW) as s (`${s.word}/${s.reading}`)}
      <li>
        <a href={address(s.word, s.entry_id ?? undefined)}>
          <span class="jp word">{s.word}</span>{#if s.reading && s.reading !== s.word}<span class="jp reading">{s.reading}</span>{/if}
          <span class="gloss">{s.translation}</span>
          <span class="facts">{dayName(s.searched_at)}{#if s.times > 1}{' · '}<span class:often={!s.has_card}>looked up {s.times} times</span>{/if}{#if s.has_card}{' · '}✓ Card{/if}</span>
        </a>
        <button class="btn" aria-label="Remove {s.word} from recent searches" title="Remove from this list" onclick={() => forget(s)}>✕</button>
      </li>
    {:else}<li class="none">Every word here has a card.</li>{/each}
  </ul>
  {#if !all && listed.length > FEW}<button class="btn" onclick={() => all = true}>Show all {listed.length}</button>{/if}
{/if}

<style>
  .title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; margin:24px 0 8px; }
  h2 { margin:0 !important; font-size:18px; }
  .title .actions { margin:0; }
  ul { list-style:none; margin:0 0 10px; padding:0; border:1px solid var(--ctp-surface0); border-radius:12px; background:var(--ctp-mantle); overflow:hidden; }
  li { display:flex; align-items:center; gap:8px; padding-right:10px; }
  li + li { border-top:1px solid var(--ctp-surface0); }
  li:hover { background:var(--ctp-surface0); }
  a { flex:1; min-width:0; display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 10px; padding:9px 4px 9px 14px; color:var(--ctp-subtext1); text-decoration:none; }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { font-size:15px; color:var(--ctp-blue); }
  .gloss { flex:1 1 160px; min-width:0; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .facts { font-size:13px; color:var(--ctp-subtext0); }
  .often { color:var(--ctp-peach); }
  .none { padding:14px; font-size:14px; color:var(--ctp-subtext0); }
  @media (max-width: 768px) { .gloss, .facts { flex-basis:100%; } }
</style>
