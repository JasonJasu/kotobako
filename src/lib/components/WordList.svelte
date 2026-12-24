<script lang="ts">
  // A titled list of dictionary words, each leading to its own page
  let { title, words, address }: { title: string; words: any[]; address: (word: string, id?: number) => string } = $props();
</script>

{#if words.length}
  <h2>{title}</h2>
  <ul>
    {#each words as w (w.entry_id)}
      <li><a href={address(w.word, w.entry_id)}><span class="jp word">{w.word}</span>{#if w.reading && w.reading !== w.word}{' '}<span class="jp reading">{w.reading}</span>{/if}{' '}<span class="gloss">{w.translation}</span></a></li>
    {/each}
  </ul>
{/if}

<style>
  h2 { margin:24px 0 8px !important; font-size:14px !important; color:var(--ctp-mauve) !important; }
  ul { list-style:none; margin:0; padding:0; }
  li + li { border-top:1px solid var(--ctp-surface0); }
  a { display:block; padding:7px 0; color:var(--ctp-subtext1); text-decoration:none; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  a:hover .word { color:var(--ctp-mauve); }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { color:var(--ctp-blue); }
  .gloss { font-size:14px; }
</style>
