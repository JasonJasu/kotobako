<script lang="ts">
  // People and places written or read like the word that was looked up
  import { getContext } from 'svelte';
  import { api } from '#lib/api.ts';
  import { playWord } from '#lib/audio.ts';
  import SpeakerIcon from '#lib/components/SpeakerIcon.svelte';

  let { names, title, few = 5, address }: { names: any[]; title: string; few?: number; address: (word: string) => string } = $props();
  const app: any = getContext('app');
  let all = $state(false);
  let error = $state('');
  let saved: Record<string, 'saving' | 'saved'> = $state({}); // by deck and name
  $effect(() => { names; all = false; error = ''; });

  const key = (n: any) => `${app.deckId}/${n.word}/${n.reading}`;
  async function save(n: any) {
    const k = key(n);
    saved[k] = 'saving'; error = '';
    try {
      await api('/api/dictionary', 'POST', { word: n.word, deck_id: app.deckId, name: n.reading });
      saved[k] = 'saved';
      app.loadStats(); app.bump();
    } catch (e: any) { delete saved[k]; error = e.message; }
  }
</script>

{#if names.length}
  <h2>{title}</h2>
  {#if error}<p class="notice bad" role="alert">{error}</p>{/if}
  <ul>
    {#each all ? names : names.slice(0, few) as n (n.word + n.reading)}
      {const state = $derived(saved[key(n)])}
      <li>
        <a href={address(n.word)}><span class="jp word">{n.word}</span>{#if n.reading !== n.word}{' '}<span class="jp reading">{n.reading}</span>{/if}</a>
        <span class="gloss">{n.meaning}{#if n.kinds.length}<small>{n.kinds.join(', ')}</small>{/if}</span>
        <button class="btn" aria-label="Listen to {n.reading}" title="Listen" onclick={() => playWord(n.word, 'Japanese', n.reading).catch(() => { error = 'No audio available'; })}><SpeakerIcon /></button>
        {#if app.deck?.language === 'Japanese' && !app.preview}<button class="btn" disabled={!!state} aria-label="Save {n.word}, {n.reading}" onclick={() => save(n)}>{state === 'saved' ? '✓ Saved' : state ? 'Saving…' : 'Save'}</button>{/if}
      </li>
    {/each}
  </ul>
  {#if names.length > few && !all}<button class="btn" onclick={() => all = true}>Show {names.length - few} more, usually rarer</button>{/if}
{/if}

<style>
  h2 { margin:24px 0 8px !important; font-size:14px !important; color:var(--ctp-mauve) !important; }
  ul { list-style:none; margin:0 0 8px; padding:0; }
  li { display:flex; align-items:center; gap:8px; padding:7px 0; }
  li + li { border-top:1px solid var(--ctp-surface0); }
  a { text-decoration:none; }
  a:hover .word { color:var(--ctp-mauve); }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { color:var(--ctp-blue); }
  .gloss { flex:1; min-width:0; font-size:14px; overflow-wrap:anywhere; }
  small { display:block; }
</style>
