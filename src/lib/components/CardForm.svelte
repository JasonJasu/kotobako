<script module lang="ts">
  export type Draft = { word: string; reading: string; meaning: string; translation: string; examples: string; notes: string };
  export const draftOf = (c: any): Draft => ({
    word: c.word, reading: c.reading ?? '', meaning: c.meaning ?? '', translation: c.translation ?? '', examples: c.examples.join('\n\n'), notes: c.notes ?? ''
  });
</script>

<script lang="ts">
  // The fields of a card. The draft belongs to the caller, so it survives closing the form.
  import type { Snippet } from 'svelte';
  import { api } from '#lib/api.ts';

  let { card, draft = $bindable(), onsaved, children }: { card: any; draft: Draft; onsaved: (fields: any) => void; children?: Snippet } = $props();
  let saving = $state(false);
  let error = $state('');
  const changed = $derived(JSON.stringify(draft) !== JSON.stringify(draftOf(card)));

  async function save(e: SubmitEvent) {
    e.preventDefault();
    saving = true; error = '';
    const fields = { ...draft, word: draft.word.trim(), notes: draft.notes.trim(), examples: draft.examples.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) };
    try { await api(`/api/cards/${card.id}`, 'PATCH', fields); onsaved(fields); }
    catch (err: any) { error = err.message; }
    saving = false;
  }
</script>

<form onsubmit={save}>
  <label>Word<input class="jp" bind:value={draft.word} required /></label>
  <label>Reading<input class="jp" bind:value={draft.reading} /></label>
  <label>Meaning<textarea rows="3" bind:value={draft.meaning}></textarea></label>
  <label>Short translation<input bind:value={draft.translation} /></label>
  <label>Examples <small>blank line between sentences, translation below each</small>
    <textarea class="jp" rows="5" bind:value={draft.examples}></textarea></label>
  <label>My notes <small>shown on the back of the card</small>
    <textarea class="jp" name="notes" rows="3" bind:value={draft.notes} placeholder="A memory aid, where you saw it, how it differs from another word…"></textarea></label>
  {#if error}<div class="error" role="alert">{error}</div>{/if}
  <div class="buttons"><button class="btn primary" disabled={saving || !changed || !draft.word.trim()}>{saving ? 'Saving…' : 'Save changes'}</button>{@render children?.()}</div>
</form>

<style>
  form, label { display:flex; flex-direction:column; }
  form { gap:10px; }
  label { gap:4px; font-size:14px; color:var(--ctp-subtext0); }
  input, textarea { width:100%; padding:9px 11px; background:var(--ctp-base); border:1px solid var(--ctp-surface2); border-radius:7px; color:var(--ctp-text); font:15px/1.5 var(--font-ui); }
  .jp { font-family:var(--font-jp); }
  textarea { resize:vertical; }
  .buttons { display:flex; flex-wrap:wrap; gap:8px; }
  .buttons > :first-child { flex:1; }
  .error { font-size:14px; color:var(--ctp-red); }
  @media (max-width: 768px) { input, textarea { font-size:16px; } }
</style>
