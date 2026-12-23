<script lang="ts">
  import { getContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import { LANGUAGES } from '$lib/languages';
  import { sse } from '$lib/sse';
  import CardList from '$lib/components/CardList.svelte';
  import ImportWords, { importer } from '$lib/components/ImportWords.svelte';

  const app: any = getContext('app');
  let form: { id?: string; name: string; language: string } | null = $state(null);
  let busy = $state(false);
  let error = $state('');

  async function save() {
    if (!form?.name.trim()) return;
    busy = true; error = '';
    try {
      const made = await api('/api/decks', form.id ? 'PATCH' : 'POST', form);
      form = null;
      await app.loadDecks();
      if (made.id) app.setDeck(made.id);
    } catch (e: any) { error = e.message; }
    busy = false;
  }
  async function remove(d: any) {
    if (!confirm(`Move "${d.name}" to the trash? You can restore it in Settings.`)) return;
    error = '';
    try {
      await api(`/api/decks?id=${d.id}`, 'DELETE');
      await app.loadDecks();
      app.bump();
    } catch (e: any) { error = e.message; }
  }
  function study(d: any) { app.setDeck(d.id); goto('/'); }

  // Ready-made JLPT decks
  let starters: { level: number; words: number }[] = $state([]);
  let making = $state('');
  $effect(() => { if (form && !form.id) api('/api/starter').then((s) => { starters = s; }).catch(() => {}); });
  async function makeStarter(level: number) {
    error = ''; making = `Making JLPT N${level}…`;
    try {
      const res = await fetch('/api/starter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level }) });
      if (!res.ok) throw new Error((await res.json()).error);
      for await (const d of sse(res)) {
        if (d.status === 'progress') making = `Making JLPT N${level}: ${d.done} of ${d.total}`;
        else if (d.status === 'error') throw new Error(d.error);
        else { await app.loadDecks(); app.setDeck(d.id); form = null; }
      }
    } catch (e: any) { error = e.message; }
    making = '';
  }
</script>

<div class="panel-page">
  <div class="top"><h1>Decks</h1><button class="btn" onclick={() => { error = ''; form = form && !form.id ? null : { name: '', language: 'Japanese' }; }}>New deck</button></div>
  {#if error}<p class="notice bad" role="alert">{error}</p>{/if}

  {#if form}
    <section>
      <h2>{form.id ? 'Change deck' : 'New deck'}</h2>
      <form class="edit" onsubmit={(e) => { e.preventDefault(); save(); }}>
        <!-- svelte-ignore a11y_autofocus (opened by pressing the button above) -->
        <label>Name<input bind:value={form.name} autofocus /></label>
        <label>Language<select bind:value={form.language}>{#each LANGUAGES as l}<option>{l}</option>{/each}</select></label>
        <button class="btn primary" disabled={busy || !form.name.trim()}>{form.id ? 'Save changes' : 'Create deck'}</button>
        <button type="button" class="btn" onclick={() => form = null}>Cancel</button>
      </form>
      {#if !form.id && form.language === 'Japanese'}
        {#if making}<p class="starter" role="status">{making}</p>
        {:else if starters.length}
          <p class="starter">Or start with a ready-made JLPT deck, easiest first:</p>
          <div class="actions">{#each starters as s}<button class="btn" onclick={() => makeStarter(s.level)}>N{s.level} · {s.words} words</button>{/each}</div>
        {:else if app.hasPack('Japanese')}<p class="starter"><a href="/dictionary#dictionaries">Update the Japanese dictionary</a> to get ready-made JLPT decks.</p>{/if}
      {/if}
    </section>
  {/if}

  <div class="decks">
    {#each app.decks as d (d.id)}
      <div class="deck" class:on={d.id === app.deckId}>
        <button class="pick" aria-pressed={d.id === app.deckId} onclick={() => app.setDeck(d.id)}><b>{d.name}</b><span>{d.language}</span></button>
        <div class="actions">
          <button class="btn" onclick={() => study(d)}>Study</button>
          <button class="btn" aria-label="Change {d.name}" onclick={() => { error = ''; form = { id: d.id, name: d.name, language: d.language }; }}>Edit</button>
          <button class="btn danger" aria-label="Delete {d.name}" onclick={() => remove(d)}>Delete</button>
        </div>
      </div>
    {/each}
  </div>

  {#if app.deck}
    <div class="top"><h2>Cards in {app.deck.name}</h2><button class="btn" aria-expanded={importer.open} onclick={() => importer.open = !importer.open}>{importer.open ? 'Close import' : 'Import words'}</button></div>
    {#if importer.open}<section><ImportWords /></section>{/if}
    <CardList />
  {/if}
</div>

<style>
  .top { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; }
  .top h1, .top h2 { margin:0; min-width:0; overflow-wrap:anywhere; }
  .top h2 { font-size:18px; }
  .edit { display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px; }
  .edit label { display:flex; flex-direction:column; gap:4px; }
  .edit label:first-child { flex:1; min-width:200px; }
  .starter { margin-top:14px; }
  .starter a { color:var(--ctp-blue); }
  .decks { display:flex; flex-direction:column; gap:8px; margin-bottom:30px; }
  .deck { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 12px 8px 6px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:12px; }
  .deck.on { border-color:var(--ctp-mauve); }
  .deck .actions { margin:0 0 0 6px; }
  .pick { flex:1; min-width:180px; display:flex; align-items:baseline; gap:10px; padding:8px; background:none; border:none; text-align:left; color:var(--ctp-subtext0); font:14px var(--font-ui); cursor:pointer; }
  .pick b { font-size:17px; font-weight:500; color:var(--ctp-text); overflow-wrap:anywhere; }
  .on .pick b { color:var(--ctp-mauve); }
</style>
