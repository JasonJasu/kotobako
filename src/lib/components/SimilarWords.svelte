<script lang="ts">
  // Words close in meaning, opposites and related words
  import WordList from '#lib/components/WordList.svelte';

  let { similar, address }: { similar: any; address: (word: string, id?: number) => string } = $props();
  let all = $state(false);
  $effect(() => { similar; all = false; });
</script>

<WordList title="Similar words" words={all ? [...similar.words, ...similar.more] : similar.words} {address} />
{#if similar.more.length && !all}<button class="btn" onclick={() => all = true}>Show {similar.more.length} more, less close or less common</button>{/if}
<WordList title="Opposites" words={similar.opposites} {address} />
<WordList title="See also" words={similar.see_also} {address} />

<style>
  .btn { margin-top:8px; }
</style>
