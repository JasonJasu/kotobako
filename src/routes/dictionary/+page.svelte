<script lang="ts">
  // The word being looked up is in the address (?q=), so Back returns to the previous word
  import { getContext, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { api } from '#lib/api.ts';
  import { openedFor } from '#lib/preview.ts';
  import { language } from '#lib/languages/index.ts';
  import { playWord } from '#lib/audio.ts';
  import { rememberSearch } from '#lib/searches.ts';
  import SpeakerIcon from '#lib/components/SpeakerIcon.svelte';
  import DeckPicker from '#lib/components/DeckPicker.svelte';
  import Dictionaries from '#lib/components/Dictionaries.svelte';
  import Pitch from '#lib/components/Pitch.svelte';
  import WorthSaving from '#lib/components/WorthSaving.svelte';
  import SearchHistory from '#lib/components/SearchHistory.svelte';
  import Names from '#lib/components/Names.svelte';
  import WordList from '#lib/components/WordList.svelte';
  import SimilarWords from '#lib/components/SimilarWords.svelte';
  import Sentence from '#lib/components/Sentence.svelte';
  import Explanations from '#lib/components/Explanations.svelte';

  const app: any = getContext('app');
  type Edits = { meaning: string; translation: string };

  let pageEl: HTMLElement;
  let input: HTMLInputElement;
  let query = $state('');
  let single: any = $state(null);
  let several: any[] = $state([]);
  let found: any = $state(null); // results of an English or romaji search
  let error: any = $state(null);
  let loading = $state(false);
  let draft: Edits | null = $state(null); // while editing
  let edited: Edits | null = $state(null); // the user's own wording, saved with the card
  let saved: Record<string, 'saving' | 'saved'> = $state({}); // by deck and entry
  let saveError = $state('');
  let changes = $state(0); // to the search history or its cards
  let packsOpen = $state(false);
  let request = 0;

  const q = $derived(page.url.searchParams.get('q')?.trim() ?? '');
  const entry = $derived(page.url.searchParams.get('entry'));
  const lang = $derived(app.deck?.language ?? 'Japanese');
  const ready = $derived(app.decks.length > 0 || app.packs.length > 0); // the deck decides the language

  const address = (word: string, id?: number) => `/dictionary?q=${encodeURIComponent(word)}${id ? `&entry=${id}` : ''}`;
  const open = (word: string, id?: number) => goto(address(word, id), { reset: false });

  async function look() {
    const mine = ++request;
    single = null; several = []; found = null; error = null; draft = null; edited = null; saveError = ''; saved = {};
    app.looked(page.url.search);
    if (!q) { loading = false; return; }
    loading = true;
    try {
      const res = await fetch(`/api/dictionary?word=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}${entry ? `&entry=${entry}` : ''}`, { headers: openedFor() });
      const data = await res.json();
      if (mine !== request) return;
      const [name] = data.names ?? [];
      rememberSearch(Array.isArray(data) ? data : data.matches ? [] : data.code === 'name' ? [{ word: name.word, language: data.language, reading: name.reading, translation: name.meaning }] : [data]);
      if (Array.isArray(data)) several = data;
      else if (data.matches) found = data;
      else if (data.error) error = data;
      else single = data;
    } catch { if (mine === request) error = { error: "Can't reach Kotobako. Is it still running?" }; }
    if (mine === request) { loading = false; pageEl.scrollTop = 0; }
  }
  $effect(() => {
    q; entry; lang;
    if (ready) untrack(() => { query = q; look(); });
  });
  $effect(() => { if (app.isNew || page.url.hash === '#dictionaries') packsOpen = true; });
  $effect(() => { if (!untrack(() => q) && matchMedia('(hover: hover)').matches) input.focus(); });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (matchMedia('(hover: none)').matches) input.blur(); // puts a phone's keyboard away
    const word = query.trim();
    if (word === q && !entry) look(); else open(word);
  }

  const key = (d: any) => `${app.deckId}/${d.entry_id ?? d.word}`;
  async function save(d: any, edits?: Edits | null) {
    const k = key(d);
    saved[k] = 'saving'; saveError = '';
    try {
      await api('/api/dictionary', 'POST', { word: d.word, deck_id: app.deckId, edits: edits ?? undefined, entry: d.entry_id });
      saved[k] = 'saved';
      app.loadStats(); app.bump();
    } catch (e: any) { delete saved[k]; saveError = e.message; }
  }
  function apply() {
    edited = draft; draft = null;
    single = { ...single, ...edited };
    delete saved[key(single)];
  }

  let toTry: string[] = $state([]); // in the preview: the words of the sample deck
  $effect(() => {
    const id = app.deckId;
    if (app.preview && id) api(`/api/cards?deck_id=${id}`).then((cards) => { if (id === app.deckId) toTry = cards.map((c: any) => c.word); }).catch(() => {});
  });

  const kanji = $derived<string[]>(single && language(single.language).characters ? [...new Set<string>(single.word.match(/\p{Script=Han}/gu))].filter((k) => k !== '々') : []);
  const meanings = (text: string) => text.split('\n').filter(Boolean);
  // Readings first, for a kanji word; otherwise other words with the same spelling
  const byReading = $derived(!!single && !single.sound && /\p{Script=Han}/u.test(single.word) && !!single.others?.some((o: any) => o.reading));
  // The word shown and its alternatives stay in one order, so the buttons don't move when pressed
  const choices = $derived(!single?.others?.length ? [] : [{ entry_id: single.entry_id, word: single.word, reading: single.reading, translation: single.translation, now: true }, ...single.others]
    .toSorted((a: any, b: any) => a.entry_id - b.entry_id));
</script>

{#snippet saveButton(d: any, edits?: Edits | null)}
  {const state = $derived(saved[key(d)])}
  {#if app.preview}<!-- nothing can be saved -->
  {:else if d.language !== lang}<span class="other">To save it, choose a {d.language} deck above</span>
  {:else}<button class="btn primary" disabled={!!state || !app.deckId} onclick={() => save(d, edits)}>{state === 'saved' ? '✓ Saved' : state ? 'Saving…' : 'Save'}</button>{/if}
{/snippet}
{#snippet match(m: any)}
  <a href={address(m.word, m.entry_id)}><span class="jp word">{m.word}</span>{#if m.reading && m.reading !== m.word}<span class="jp reading">{m.reading}</span>{/if}{#if m.common}<span class="common">common</span>{/if}<span class="gloss">{m.translation}</span></a>
{/snippet}
{#snippet meaningList(text: string)}
  {const list = $derived(meanings(text))}
  {#if list.length > 1 && list.every((m) => /^\d+\. /.test(m))}<ol>{#each list as m}<li>{m.replace(/^\d+\. /, '')}</li>{/each}</ol>
  {:else}<div class="plain">{text}</div>{/if}
{/snippet}

<div class="panel-page" bind:this={pageEl}>
  <form class="search" onsubmit={submit} role="search">
    <input bind:this={input} bind:value={query} class="jp" type="search" enterkeyhint="search" aria-label="Look up a word" autocomplete="off" autocapitalize="off" spellcheck="false"
      placeholder={language(lang).searchHint ?? `${lang} or English`} />
    <button class="btn">Look up</button>
  </form>
  <div class="deck">
    {#if app.preview}<span>Language</span><DeckPicker label="Language" />
    {:else}<span>Save words to</span><DeckPicker label="Save words to" /><span>{lang}</span>{#if q}<a href="/dictionary">Search history</a>{/if}{/if}
  </div>

  <div aria-live="polite" aria-busy={loading}>
  {#if loading}<p class="hint">Looking up <span class="jp">{q}</span>…</p>{/if}

  {#if error?.code === 'name'}
    <Names names={error.names} title="Names: {error.word}" few={8} {address} />
    <p class="hint">It's only in the name dictionary, not among ordinary words.</p>
  {:else if error}
    <section>
      <p>{error.code === 'not_found' ? `Not in the ${error.language} dictionary.${error.language === lang && app.decks.some((d: any) => d.language !== error.language) ? ` To look it up in another language, choose ${app.preview ? 'it' : 'a deck in that language'} above.` : ''}` : error.error}</p>
      <div class="actions">
        {#if error.code === 'no_dictionary' && app.managesPacks}<button class="btn" onclick={() => packsOpen = true}>Install it below</button>{/if}
        {#if error.suggestions?.length}<span>Did you mean</span>{/if}
        {#each error.suggestions ?? [] as s}<button class="btn jp" onclick={() => open(s)}>{s}</button>{/each}
      </div>
    </section>
  {/if}
  {#if error}
    {#if error.containing}<WordList title="Words with {error.word} in them" words={error.containing} {address} />{/if}
    {#if error.parts?.length}
      <h2>Words inside <span class="jp">{error.word}</span></h2>
      <div class="matches">
        {#each error.parts as p (p.word)}
          {#if p.entry_id || p.name}{@render match(p)}{:else}<p><span class="jp">{p.word}</span>: {p.translation ?? 'not in the dictionary'}</p>{/if}
        {/each}
      </div>
    {/if}
  {/if}

  {#if single}
    <div class="head">
      <div class="title">
        <h1 class="jp">{single.word}</h1>
        {#if single.reading}<div class="reading jp"><Pitch reading={single.reading} accents={single.pitch} /></div>{/if}
        {#if single.also_read?.length}<div>also read <span class="jp">{single.also_read.join('、')}</span></div>{/if}
        {#if single.originalWord && single.originalWord.toLowerCase() !== single.word}<div><span class="jp">{single.originalWord}</span> is a form of <span class="jp">{single.word}</span>.{#if single.own_entry}{' '}<a href={address(single.originalWord.toLowerCase(), single.own_entry)}>Its own meanings</a>{/if}</div>{/if}
        {#if single.form_of?.length}<div>Also a form of {#each single.form_of as w, i}{i ? ' and ' : ''}<a href={address(w)}>{w}</a>{/each}</div>{/if}
      </div>
      <div class="actions tags">
        {#each kanji as k}<a class="btn jp" href="/writing/{k}" title="About {k}, its readings and other words" aria-label="About {k}">{k}</a>{/each}
        <button class="btn" onclick={() => playWord(single.word, single.language, single.reading ?? '').catch(() => { saveError = 'No audio available'; })}><SpeakerIcon /> Listen</button>
        {#if single.level}<span class="tag" title="{language(single.language).levels?.name} level. {language(single.language).levels?.about}">{single.level}</span>{/if}
        {#if single.word_class && single.word_class !== 'other'}<span class="tag">{single.word_class}</span>{/if}
      </div>
      <div class="actions save">
        {#if single.language === lang && !app.preview}<button class="btn" onclick={() => draft = draft ? null : { meaning: single.meaning, translation: single.translation }}>{draft ? 'Cancel' : 'Edit'}</button>{/if}
        {#if !draft}{@render saveButton(single, edited)}{/if}
      </div>
    </div>
    {#if saveError}<p class="notice bad" role="alert">{saveError}</p>{/if}

    {#if choices.length}
      <h2>{byReading ? 'Readings' : single.sound ? `Words read ${single.sound}` : 'Words with this spelling'}</h2>
      <div class="choices">
        {#each choices as o (o.entry_id)}
          <button aria-pressed={!!o.now} onclick={() => { if (!o.now) open(single.sound ?? single.word, o.entry_id); }}>
            <b class="jp">{byReading ? (o.reading ?? o.word) : o.word}{!byReading && o.reading && o.reading !== o.word ? `（${o.reading}）` : ''}</b><span>{o.translation}</span>
          </button>
        {/each}
      </div>
    {/if}

    <div class={['columns', { wide: !single.conjugation }]}>
      <div>
        <h2>Meaning</h2>
        {#if draft}
          <form class="edit" onsubmit={(e) => { e.preventDefault(); apply(); }}>
            <label>Meaning<textarea rows="5" bind:value={draft.meaning}></textarea></label>
            <label>Short translation<input bind:value={draft.translation} /></label>
            <button class="btn primary">Use this wording</button>
          </form>
        {:else}
          {@render meaningList(single.meaning)}
          {#if single.translation && !single.meaning.includes(single.translation)}<div class="plain">{single.translation}</div>{/if}
        {/if}
        {#if app.settings.explanations && single.explanations?.length}<Explanations of={single} furigana={app.settings.furigana} {open} />{/if}
        {#if single.examples?.length}
          <h2>Examples</h2>
          {#each single.examples.slice(0, 2) as ex, i}
            {const [text, en] = $derived(ex.split('\n'))}
            <div class="example jp">{#if single.sentences}<Sentence tokens={single.sentences[i]} lang="Japanese" furigana={app.settings.furigana} />{:else}{text}{/if}</div>
            {#if en}<div class="english">{en}</div>{/if}
          {/each}
        {/if}
        {#if single.words?.length}
          <h2>Words in these examples</h2>
          <div class="actions">{#each single.words as w}<a class="btn jp" href={address(w)}>{w}</a>{/each}</div>
        {/if}
        {#if single.similar}<SimilarWords similar={single.similar} {address} />{/if}
        {#if single.alike}<WordList title="Easily confused with" words={single.alike} {address} />{/if}
        {#if single.english}<WordList title="If you meant the English word “{q}”" words={single.english} {address} />{/if}
        {#if single.containing}<WordList title="Words with {single.word} in them" words={single.containing} {address} />{/if}
        {#if single.names}<Names names={single.names} title="Also a name" few={3} {address} />{/if}
      </div>
      {#if single.conjugation}
        <div>
          <h2>Conjugation</h2>
          <table>
            <thead><tr><td></td><th>Yes</th><th>No</th></tr></thead>
            <tbody>{#each single.conjugation as f}
              <tr><th>{f.name}</th>{#each [f.yes, f.no] as form}<td class="jp">{#if form}<Sentence tokens={[{ t: form.map((p: any) => p[0]).join(''), click: false, ruby: form }]} lang="Japanese" furigana={app.settings.furigana} />{:else}–{/if}</td>{/each}</tr>
            {/each}</tbody>
          </table>
        </div>
      {/if}
    </div>
  {/if}

  {#if found}
    {#if found.matches.length}<h2>“{found.query}” in {found.language}</h2>{/if}
    <div class="matches">
      {#each found.matches as m (m.entry_id)}{@render match(m)}{/each}
    </div>
    {#if found.names}<Names names={found.names} title="Names" {address} />{/if}
  {/if}

  {#if several.length}
    {#if saveError}<p class="notice bad" role="alert">{saveError}</p>{/if}
    {#each several as r, i (i)}
      <section>
        {#if r.error}<p><span class="jp">{r.word}</span>: {r.error}</p>
          {#if r.parts?.length}<div class="matches">{#each r.parts.filter((p: any) => p.entry_id) as p (p.word)}{@render match(p)}{/each}</div>{/if}
        {:else}
          <div class="row"><a class="jp word" href={address(r.word, r.entry_id)}>{r.word}</a>{#if r.reading}<span class="jp reading">{r.reading}</span>{/if}{#if r.word_class && r.word_class !== 'other'}<span class="tag">{r.word_class}</span>{/if}<span class="push">{@render saveButton(r)}</span></div>
          {@render meaningList(r.meaning)}
          {#if r.examples?.length}
            {const [text, en] = $derived(r.examples[0].split('\n'))}
            <div class="example jp">{#if r.sentences}<Sentence tokens={r.sentences[0]} lang="Japanese" furigana={app.settings.furigana} />{:else}{text}{/if}</div>
            {#if en}<div class="english">{en}</div>{/if}
          {/if}
        {/if}
      </section>
    {/each}
  {/if}
  {#if !q}<p class="hint">{app.isNew ? 'Install the dictionary of the language you want to learn. Then you can look up words here.' : 'Look up one word, or several separated by spaces.'}</p>
    {#if app.preview}
      {#if toTry.length}<h2>Words to try</h2><div class="actions">{#each toTry as w}<a class="btn jp" href={address(w)}>{w}</a>{/each}</div>{/if}
    {:else if ready}
      <WorthSaving language={lang} {address} version={changes} onchange={() => changes++} />
      <SearchHistory language={lang} {address} version={changes} onchange={() => changes++} />
    {/if}
  {/if}
  </div>

  {#if app.managesPacks}<Dictionaries bind:open={packsOpen} onchange={look} />{/if}
</div>

<style>
  .panel-page { --wide:1000px; }
  .search { display:flex; gap:8px; }
  .search input { flex:1; min-width:0; font-size:18px !important; padding:11px 14px !important; }
  .deck { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:10px 0 22px; }
  .deck a { margin-left:auto; color:var(--ctp-blue); }
  .hint { color:var(--ctp-subtext0); }
  .head { display:flex; align-items:flex-end; flex-wrap:wrap; gap:12px 18px; }
  h1 { font-size:54px !important; font-weight:400 !important; line-height:1.2; margin:0 !important; overflow-wrap:anywhere; }
  .reading { font-size:20px; color:var(--ctp-blue); }
  .title a { color:var(--ctp-blue); }
  .tags { align-items:center; }
  .tag { padding:2px 9px; font-size:13px; background:var(--ctp-surface0); border-radius:6px; }
  .save { margin-left:auto !important; }
  h2 { margin:24px 0 8px !important; font-size:14px !important; color:var(--ctp-mauve) !important; }
  .choices { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap:8px; }
  .choices button { padding:10px 14px; text-align:left; background:none; border:1px solid var(--ctp-surface1); border-radius:9px; color:var(--ctp-subtext1); font:14px/1.5 var(--font-ui); cursor:pointer; min-width:0; }
  .choices button:hover { border-color:var(--ctp-mauve); }
  .choices b { display:block; font-size:18px; font-weight:400; color:var(--ctp-text); }
  .choices span { display:-webkit-box; -webkit-line-clamp:2; line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .choices [aria-pressed=true] { border-color:var(--ctp-mauve); background:var(--ctp-surface0); }
  .choices [aria-pressed=true] b { color:var(--ctp-mauve); }
  .columns { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:0 32px; }
  .columns.wide { grid-template-columns:minmax(0,1fr); }
  ol { list-style:decimal; padding-left:24px; }
  ol, .plain { font-size:16px; color:var(--ctp-text); }
  li { margin:3px 0; }
  .plain { white-space:pre-line; }
  .example { font-size:19px; line-height:2; color:var(--ctp-text); }
  .english { font-size:15px; margin-bottom:12px; }
  table { width:100%; border-collapse:collapse; }
  tr { border-bottom:1px solid var(--ctp-surface0); }
  th { padding:5px 8px 5px 0; text-align:left; vertical-align:baseline; font-size:14px; font-weight:400; color:var(--ctp-subtext0); }
  td { padding:5px 8px 5px 0; vertical-align:baseline; font-size:17px; line-height:1.9; color:var(--ctp-text); }
  .edit { display:flex; flex-direction:column; gap:10px; align-items:flex-start; }
  .edit label { display:flex; flex-direction:column; gap:4px; width:100%; }
  .edit textarea { padding:9px; background:var(--ctp-base); border:1px solid var(--ctp-surface2); border-radius:7px; color:var(--ctp-text); font:16px/1.6 var(--font-ui); resize:vertical; }
  .matches { display:flex; flex-direction:column; gap:6px; }
  .matches a { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 12px; padding:10px 14px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:9px; color:var(--ctp-subtext1); text-decoration:none; }
  .matches a:hover { border-color:var(--ctp-mauve); }
  .word { font-size:22px; color:var(--ctp-text); text-decoration:none; }
  .matches .reading, section .reading { font-size:16px; }
  .common { font-size:13px; color:var(--ctp-green); }
  .gloss { flex-basis:100%; font-size:15px; }
  section .row { justify-content:flex-start; align-items:baseline; padding-top:0; }
  .push { margin-left:auto; }
  .other { font-size:14px; color:var(--ctp-subtext0); }
  @media (max-width: 768px) {
    h1 { font-size:46px !important; }
    .columns { grid-template-columns:minmax(0,1fr); }
    .save { width:100%; margin-left:0 !important; }
    .save :global(.btn.primary) { flex:1; }
    td { font-size:16px; }
  }
</style>
