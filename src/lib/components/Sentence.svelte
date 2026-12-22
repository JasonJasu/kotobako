<script lang="ts">
  // A sentence with furigana; words can be clicked when `onword` is given
  import HoverAudio from './HoverAudio.svelte';

  type Token = { t: string; click: boolean; ruby?: [string, string | null][]; key?: boolean };
  let { tokens, lang, furigana, onword }: { tokens: Token[]; lang: string; furigana: boolean; onword?: (e: MouseEvent, word: string) => void } = $props();
  const closes = (t: Token) => /^[。、！？」』）]/.test(t.t); // never starts a line
</script>

{#snippet text(tok: Token)}{#if furigana && tok.ruby}{#each tok.ruby as [t, r]}{#if r}<ruby>{t}<rt>{r}</rt></ruby>{:else}{t}{/if}{/each}{:else}{tok.t}{/if}{/snippet}

{#snippet word(tok: Token)}{#if tok.click && onword}<HoverAudio word={tok.t} {lang}><button type="button" class="word-tok" onclick={(e) => onword(e, tok.t)}>{@render text(tok)}</button></HoverAudio>{:else if tok.key}<mark>{@render text(tok)}</mark>{:else}{@render text(tok)}{/if}{/snippet}

{#each tokens as tok, i}{#if !(i && closes(tok))}{#if tokens[i + 1] && closes(tokens[i + 1])}<span class="keep">{@render word(tok)}{tokens[i + 1].t}</span>{:else}{@render word(tok)}{/if}{:else if closes(tokens[i - 1])}{tok.t}{/if}{/each}

<style>
  .keep { white-space:nowrap; }
  .word-tok { background:none; border:none; border-bottom:1px dashed var(--ctp-overlay1); padding:0; color:inherit; font:inherit; cursor:pointer; }
  .word-tok:hover { color:var(--ctp-blue); border-bottom-color:var(--ctp-blue); }
  mark { background:none; color:var(--ctp-mauve); }
  rt { font-size:.55em; color:var(--ctp-overlay2); user-select:none; }
</style>
