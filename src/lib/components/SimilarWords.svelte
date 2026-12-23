<script lang="ts">
  // Words close in meaning, opposites and related words, each leading to its own page
  let { similar, address }: { similar: any; address: (word: string, id?: number) => string } = $props();
  let all = $state(false);
  $effect(() => { similar; all = false; });
</script>

{#snippet list(title: string, words: any[])}
  {#if words.length}
    <h2>{title}</h2>
    <ul>
      {#each words as w (w.entry_id)}
        <li><a href={address(w.word, w.entry_id)}><span class="jp word">{w.word}</span>{#if w.reading && w.reading !== w.word}{' '}<span class="jp reading">{w.reading}</span>{/if}{' '}<span class="gloss">{w.translation}</span></a></li>
      {/each}
    </ul>
  {/if}
{/snippet}

{@render list('Similar words', all ? [...similar.words, ...similar.more] : similar.words)}
{#if similar.more.length && !all}<button class="btn" onclick={() => all = true}>Show {similar.more.length} more, less close or less common</button>{/if}
{@render list('Opposites', similar.opposites)}
{@render list('See also', similar.see_also)}

<style>
  h2 { margin:24px 0 8px !important; font-size:14px !important; color:var(--ctp-mauve) !important; }
  ul { list-style:none; margin:0; padding:0; }
  li + li { border-top:1px solid var(--ctp-surface0); }
  a { display:block; padding:7px 0; color:var(--ctp-subtext1); text-decoration:none; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  a:hover .word { color:var(--ctp-mauve); }
  .word { font-size:19px; color:var(--ctp-text); }
  .reading { color:var(--ctp-blue); }
  .gloss { font-size:14px; }
  .btn { margin-top:8px; }
</style>
