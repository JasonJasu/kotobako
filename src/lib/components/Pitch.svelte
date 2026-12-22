<script lang="ts">
  // The reading with its pitch: a line over the high part, ending in a drop where the voice falls
  let { reading, accents }: { reading: string; accents?: number[] | null } = $props();
  const morae = $derived(reading.match(/.[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]?/gu) ?? []);
  const high = (i: number, n: number) => (n === 1 ? i === 0 : i > 0 && (n === 0 || i < n));
  const describe = (n: number) => (n === 0 ? 'flat: rises and stays high' : `falls after ${morae[n - 1]}`);
</script>

{#if accents?.length}
  {#each accents.filter((n) => n <= morae.length) as n, k}{#if k}<span class="or">or</span>{/if}<span class="pitch" title="Pitch accent {n}: {describe(n)}">{#each morae as m, i}<span class:high={high(i, n)} class:drop={i === n - 1}>{m}</span>{/each}<small>{n}</small></span>{/each}
{:else}{reading}{/if}

<style>
  .pitch { display:inline-block; padding-top:2px; }
  .pitch span { display:inline-block; line-height:1.35; border-top:1px solid transparent; }
  .pitch .high { border-top-color:var(--ctp-peach); }
  .pitch .drop { border-right:1px solid var(--ctp-peach); padding-right:1px; }
  small { margin-left:5px; font-size:.8em; color:var(--ctp-overlay2); }
  .or { margin:0 6px; font-size:.8em; color:var(--ctp-overlay2); }
</style>
