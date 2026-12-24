<script lang="ts">
  // What a word means, in the language itself. Every word in it can be looked up.
  import Sentence from '#lib/components/Sentence.svelte';

  let { of, furigana, open }: { of: any; furigana: boolean; open: (word: string) => void } = $props();
</script>

<h2>Meaning in {of.language}</h2>
<ol class={['jp', { one: of.explanations.length === 1 }]}>
  {#each of.explanations as e}
    <li>{#if e.label}<small>{e.label}</small>{/if}<Sentence tokens={e.tokens} lang={of.language} {furigana} onword={(_, word) => open(word)} /></li>
  {/each}
</ol>
<p class="source">From <a href="https://ja.wiktionary.org/wiki/{encodeURIComponent(of.word)}" target="_blank" rel="noreferrer">Wiktionary</a></p>

<style>
  h2 { margin:24px 0 8px !important; font-size:14px !important; color:var(--ctp-mauve) !important; }
  ol { margin:0; padding-left:24px; list-style:decimal; font-size:17px; line-height:2; color:var(--ctp-text); }
  ol.one { list-style:none; padding-left:0; }
  /* Nearly every word can be pressed, so they are only underlined when pointed at */
  ol :global(.word-tok) { border-bottom-color:transparent; }
  ol :global(.word-tok:hover), ol :global(.word-tok:focus-visible) { border-bottom-color:var(--ctp-blue); }
  li small { margin-right:8px; padding:1px 6px; border:1px solid var(--ctp-surface1); border-radius:4px; font-size:12px; color:var(--ctp-subtext0); }
  .source { margin:4px 0 0; font-size:12px; color:var(--ctp-subtext0); }
</style>
