<script lang="ts">
  import { getContext } from 'svelte';
  import { api } from '#lib/api.ts';
  import { playWord } from '#lib/audio.ts';
  import { rememberSearch } from '#lib/searches.ts';
  import Sentence from '#lib/components/Sentence.svelte';
  import SpeakerIcon from '#lib/components/SpeakerIcon.svelte';

  let { word, lang, deckId, place, furigana, explain, onclose, onsaved }:
    { word: string; lang: string; deckId: string; place: string; furigana: boolean; explain: boolean; onclose: () => void; onsaved: () => void } = $props();

  const app: any = getContext('app');
  let data: any = $state(null);
  let edits: { meaning: string; translation: string } | null = $state(null);
  let changed: { meaning: string; translation: string } | null = $state(null);
  let error = $state('');
  let saving = $state(false);
  let request = 0;

  async function look(w: string) {
    const mine = ++request;
    data = null; edits = null; changed = null; error = '';
    try {
      const found = await api(`/api/dictionary?word=${encodeURIComponent(w)}&lang=${encodeURIComponent(lang)}`);
      if (mine === request) { data = found; rememberSearch([found]); }
    } catch (e: any) { if (mine === request) error = `${w}: ${e.message}`; }
  }
  $effect(() => { look(word); });

  function apply() {
    data = { ...data, ...edits };
    changed = edits; edits = null;
  }
  async function save() {
    saving = true; error = '';
    try {
      await api('/api/dictionary', 'POST', { word: data.word, deck_id: deckId, edits: changed, entry: data.entry_id });
      onsaved();
    } catch (e: any) { error = e.message; }
    saving = false;
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') onclose(); }}
  onclick={(e) => { if (!(e.target as HTMLElement).closest('.word-popup, .word-tok')) onclose(); }} />

<div class="word-popup" style={place} role="dialog" aria-label="Dictionary">
  {#if data}
    <div class="wp-header">
      <span class="wp-word jp">{data.word}</span>
      {#if data.reading}<span class="wp-reading jp">{data.reading}</span>{/if}
      <div class="wp-header-btns">
        <button class="wp-icon-btn" aria-label="Play" onclick={() => playWord(data.word, lang, data.reading ?? '').catch(() => (error = 'No audio available'))}><SpeakerIcon /></button>
        {#if !app.preview}<button class={['wp-icon-btn', { active: !!edits }]} aria-label={edits ? 'Cancel edit' : 'Edit'}
          onclick={() => edits = edits ? null : { meaning: data.meaning, translation: data.translation }}>{edits ? '✕' : '✎'}</button>{/if}
      </div>
    </div>
    {#if edits}
      <textarea class="wp-edit-field jp" rows="3" aria-label="Meaning" bind:value={edits.meaning}></textarea>
      <input class="wp-edit-eng" aria-label="English translation" bind:value={edits.translation} />
      <div class="wp-edit-actions"><button class="wp-action-btn apply" onclick={apply}>✓ Apply</button></div>
    {:else}
      <div class="wp-body">
        <div class="wp-meaning jp">{data.meaning}</div>
        {#if data.translation && !data.meaning.includes(data.translation)}<div class="wp-eng">{data.translation}</div>{/if}
        {#if explain && data.explanations?.length}
          <div class="wp-explained">
            <div class="wp-lbl">説明</div>
            {#each data.explanations.slice(0, 2) as e}
              <div class="jp">{#if e.label}<small>{e.label}</small>{/if}<Sentence tokens={e.tokens} {lang} {furigana} onword={(_, w) => look(w)} /></div>
            {/each}
          </div>
        {/if}
        {#if data.words?.length}
          <div class="wp-words">{#each data.words as w}<button class="wp-word-chip jp" onclick={() => look(w)}>{w}</button>{/each}</div>
        {/if}
      </div>
      {#if !app.preview}<button class="wp-add" onclick={save} disabled={saving || (data.in_deck && !changed)}>
        {saving ? 'Adding…' : data.in_deck && !changed ? '✓ Already a card' : '＋ Save to deck'}
      </button>{/if}
    {/if}
  {:else if !error}
    <div class="wp-shimmer"><div class="sk-word"></div><div class="sk-line"></div><div class="sk-line short"></div></div>
  {/if}
  {#if error}<div class="wp-eng">{error}</div>{/if}
</div>

<style>
.word-popup { position:fixed; z-index:500; width:300px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); border-radius:12px; padding:12px; box-shadow:0 10px 32px rgba(0,0,0,.35); display:flex; flex-direction:column; gap:7px; pointer-events:all; }
.wp-shimmer { display:flex; flex-direction:column; gap:8px; }
.wp-header { display:flex; align-items:baseline; gap:7px; flex-wrap:wrap; }
.wp-word { font-size:22px; color:var(--ctp-text); }
.wp-reading { font-size:15px; color:var(--ctp-blue); }
.wp-header-btns { margin-left:auto; display:flex; gap:4px; align-items:center; }
.wp-icon-btn { padding:2px 7px; background:none; border:1px solid var(--ctp-surface2); border-radius:5px; color:var(--ctp-subtext0); font-size:14px; cursor:pointer; transition:color .15s,border-color .15s; }
.wp-icon-btn:hover:not(:disabled) { color:var(--ctp-lavender); border-color:var(--ctp-lavender); }
.wp-icon-btn.active { color:var(--ctp-red); border-color:var(--ctp-red); }
.wp-icon-btn:disabled { opacity:.4; cursor:not-allowed; }
.wp-body { display:flex; flex-direction:column; gap:7px; min-height:0; overflow-y:auto; } /* saving stays in sight */
.wp-meaning { white-space:pre-line; font-size:15px; color:var(--ctp-subtext1); line-height:1.65; }
.wp-eng { font-size:14px; color:var(--ctp-subtext0); }
.wp-explained { padding-top:6px; border-top:1px solid var(--ctp-surface0); font-size:15px; color:var(--ctp-subtext1); line-height:1.9; }
.wp-explained small { margin-right:6px; padding:1px 5px; border:1px solid var(--ctp-surface1); border-radius:4px; font-size:11px; color:var(--ctp-subtext0); }
/* Nearly every word can be pressed, so they are only underlined when pointed at */
.wp-explained :global(.word-tok:not(:hover, :focus-visible)) { border-bottom-color:transparent; }
.wp-lbl { font-size:12px; font-weight:700; letter-spacing:.14em; color:var(--ctp-teal); }
.wp-words { display:flex; flex-wrap:wrap; gap:4px; padding-top:2px; }
.wp-word-chip { padding:2px 8px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface1); border-radius:5px; color:var(--ctp-subtext1); font-size:14px; font-family:var(--font-jp); cursor:pointer; transition:background .15s,color .15s,border-color .15s; }
.wp-word-chip:hover { background:var(--ctp-surface1); color:var(--ctp-blue); border-color:var(--ctp-blue); }
.wp-edit-field { width:100%; background:var(--ctp-base); border:1px solid var(--ctp-mauve); border-radius:6px; color:var(--ctp-text); font-family:var(--font-jp); font-size:14px; padding:6px 8px; resize:none; outline:none; line-height:1.7; }
.wp-edit-eng { width:100%; background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:6px; color:var(--ctp-subtext1); font-family:var(--font-ui); font-size:14px; padding:5px 8px; outline:none; }
.wp-edit-eng:focus { border-color:var(--ctp-mauve); }
.wp-edit-actions { display:flex; gap:5px; }
.wp-action-btn { flex:1; padding:6px; border:none; border-radius:6px; font-size:14px; font-family:var(--font-ui); font-weight:600; cursor:pointer; }
.wp-action-btn.apply { background:var(--ctp-surface1); color:var(--ctp-text); }
.wp-action-btn.apply:hover { background:var(--ctp-surface2); }
.wp-add { flex-shrink:0; padding:7px; background:var(--ctp-mauve); border:none; border-radius:7px; color:var(--ctp-crust); font-size:14px; font-family:var(--font-ui); font-weight:700; cursor:pointer; transition:opacity .15s; }
.wp-add:hover:not(:disabled) { opacity:.85; }
.wp-add:disabled { opacity:.4; cursor:not-allowed; }
.sk-word { height:20px; width:55%; border-radius:5px; }
.sk-line { height:11px; width:90%; border-radius:4px; }
.sk-line.short { width:60%; }
.sk-word, .sk-line { background:linear-gradient(90deg,var(--ctp-surface0) 25%,var(--ctp-surface1) 50%,var(--ctp-surface0) 75%); background-size:200%; animation:shimmer 1.3s infinite; }
@keyframes shimmer { to { background-position:-200% 0; } }
@media (max-width: 768px) {
  .word-popup { left:8px !important; right:8px; top:auto !important; bottom:8px !important; max-height:60vh !important; width:auto; }
  .wp-meaning, .wp-explained, .wp-word-chip { font-size:16px; }
  .wp-add { padding:12px; font-size:14px; }
}
</style>
