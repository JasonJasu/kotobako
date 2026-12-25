<script lang="ts">
  import { getContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '#lib/api.ts';
  import { isBackup, isDeckFile } from '#lib/file-kinds.ts';
  import { language, LANGUAGES } from '#lib/languages/index.ts';
  import { sse } from '#lib/sse.ts';
  import CardList from '#lib/components/CardList.svelte';
  import ImportWords, { importer } from '#lib/components/ImportWords.svelte';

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

  // Deck files
  let opened: any = $state(null); // the file being looked at, before it is added
  let added = $state('');
  async function openFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; opened = null; error = ''; added = '';
    if (!file) return;
    let data: any = null;
    try { data = JSON.parse(await file.text()); } catch { /* reported below */ }
    if (isBackup(data)) error = 'This is a backup of everything. Open it with Settings → Restore a backup.';
    else if (!isDeckFile(data) || !Array.isArray(data.cards)) error = "This isn't a Kotobako deck file";
    else { opened = data; form = null; }
  }
  const hasProgress = $derived(!!opened?.cards.some((c: any) => c?.last_quality >= 0));
  async function addFile(progress: boolean) {
    busy = true; error = '';
    try {
      const made = await api('/api/decks/file', 'POST', { file: opened, progress });
      opened = null;
      await app.loadDecks();
      app.setDeck(made.id);
      added = `Added ${made.name} with ${made.cards} card${made.cards === 1 ? '' : 's'}`;
    } catch (e: any) { error = e.message; }
    busy = false;
  }

  // Ready-made decks
  let starters: { level: number; name: string; label: string }[] = $state([]);
  let making = $state('');
  const newLanguage = $derived.by(() => (form && !form.id ? form.language : null));
  $effect(() => {
    const lang = newLanguage;
    starters = [];
    if (lang) api(`/api/starter?language=${encodeURIComponent(lang)}`).then((s) => { if (lang === newLanguage) starters = s; }).catch(() => {});
  });
  const levelPack = $derived(app.hasPack(newLanguage) && app.packs.find((p: any) => p.language === newLanguage && p.levels && !p.installed));
  async function makeStarter({ level, name }: { level: number; name: string }, lang: string) {
    error = ''; making = `Making ${name}…`;
    try {
      const res = await fetch('/api/starter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level, language: lang }) });
      if (!res.ok) throw new Error((await res.json()).error);
      for await (const d of sse(res)) {
        if (d.status === 'progress') making = `Making ${name}: ${d.done} of ${d.total}`;
        else if (d.status === 'error') throw new Error(d.error);
        else { await app.loadDecks(); app.setDeck(d.id); form = null; }
      }
    } catch (e: any) { error = e.message; }
    making = '';
  }
</script>

<div class="panel-page">
  <div class="top"><h1>Decks</h1><div class="actions"><label class="btn">Open deck file<input type="file" accept=".json,application/json" onchange={openFile} disabled={busy} /></label>
    <button class="btn" onclick={() => { error = ''; added = ''; opened = null; form = form && !form.id ? null : { name: '', language: 'Japanese' }; }}>New deck</button></div></div>
  {#if error}<p class="notice bad" role="alert">{error}</p>{/if}

  {#if added}<p class="notice" role="status">{added}</p>{/if}

  {#if opened}
    <section>
      <h2>Add “{opened.name}”?</h2>
      <p>{opened.language} · {opened.cards.length} card{opened.cards.length === 1 ? '' : 's'}{opened.created ? ` · saved ${new Date(opened.created).toLocaleDateString()}` : ''}. It's added as a new deck, so your other decks don't change.</p>
      <div class="actions">
        {#if hasProgress}<button class="btn primary" disabled={busy} onclick={() => addFile(true)}>Add with progress</button>
          <button class="btn" disabled={busy} onclick={() => addFile(false)}>Add as new cards</button>
        {:else}<button class="btn primary" disabled={busy} onclick={() => addFile(false)}>Add deck</button>{/if}
        <button class="btn" disabled={busy} onclick={() => opened = null}>Cancel</button>
      </div>
    </section>
  {/if}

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
      {#if !form.id}
        {#if making}<p class="starter" role="status">{making}</p>
        {:else if starters.length}
          <p class="starter">Or start with a ready-made deck{app.hasLevels(form.language) ? ', easiest level first' : ' of the words used most'}:</p>
          <div class="actions">{#each starters as s}<button class="btn" onclick={() => makeStarter(s, form!.language)}>{s.label}</button>{/each}</div>
        {/if}
        {#if !making && levelPack}<p class="starter"><a href="/dictionary#dictionaries">Install “{levelPack.name}”</a> to get decks by level{language(form.language).levels?.name === 'CEFR' ? ', from A1' : ''}.</p>{/if}
      {/if}
    </section>
  {/if}

  <div class="decks">
    {#each app.decks as d (d.id)}
      <div class={['deck', { on: d.id === app.deckId }]}>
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
    <div class="top"><h2>Cards in {app.deck.name}</h2><div class="actions"><a class="btn" href="/api/decks/file?deck_id={app.deckId}" download title="This deck with its progress, in one file">Save deck as file</a>
      <button class="btn" aria-expanded={importer.open} onclick={() => importer.open = !importer.open}>{importer.open ? 'Close import' : 'Import words'}</button></div></div>
    {#if importer.open}<section><ImportWords /></section>{/if}
    <CardList />
  {/if}
</div>

<style>
  .top { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px 12px; margin-bottom:14px; }
  .top .actions { margin:0; }
  label.btn { position:relative; }
  label.btn input { position:absolute; opacity:0; width:1px; height:1px; }
  label.btn:focus-within { outline:2px solid var(--ctp-mauve); }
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
