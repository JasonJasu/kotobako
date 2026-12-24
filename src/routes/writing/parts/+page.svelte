<script lang="ts">
  import { api } from '#lib/api.ts';

  let parts: { part: string; label: string; strokes: number }[] = $state([]);
  let kanji: any[] = $state([]);
  let possible: string[] | null = $state(null);
  let total = $state(0);
  let chosen: string[] = $state([]);
  let error = $state('');
  let request = 0;

  $effect(() => {
    const mine = ++request;
    api(`/api/kanji/parts?parts=${encodeURIComponent(chosen.join(''))}`)
      .then((r) => { if (mine === request) { ({ parts, kanji, possible, total } = r); error = ''; } })
      .catch((e) => { if (mine === request) error = e.message; });
  });
  const groups = $derived([...new Set(parts.map((p) => p.strokes))].map((n) => ({ n, parts: parts.filter((p) => p.strokes === n) })));
  const toggle = (p: string) => { chosen = chosen.includes(p) ? chosen.filter((x) => x !== p) : [...chosen, p]; };
</script>

<div class="panel-page">
  <h1>Find a kanji by its parts</h1>
  {#if error}<p class="notice bad">{error}</p>
  {:else}
    <p>Pick the parts you can see. Parts that no longer fit fade out.</p>
    <section class="found" aria-live="polite">
      {#if chosen.length}
        <div class="actions"><span>{total} kanji{total > kanji.length ? `, first ${kanji.length} shown` : ''}</span><button class="btn" onclick={() => chosen = []}>Clear</button></div>
        <div class="results">{#each kanji as k (k.literal)}<a class="jp" href="/writing/{k.literal}" title={k.meanings}>{k.literal}</a>{/each}</div>
      {:else}<p>The kanji show up here.</p>{/if}
    </section>
    {#each groups as g (g.n)}
      <div class="group"><small>{g.n}</small>
        <div>{#each g.parts as p (p.part)}
          <button class={['part jp', { on: chosen.includes(p.part) }]} aria-pressed={chosen.includes(p.part)}
            disabled={!!possible && !possible.includes(p.part) && !chosen.includes(p.part)} onclick={() => toggle(p.part)}>{p.label}</button>
        {/each}</div>
      </div>
    {/each}
  {/if}
</div>

<style>
  .found { position:sticky; top:0; z-index:2; }
  .actions { justify-content:space-between; align-items:center; margin:0 0 8px; }
  .results { display:flex; flex-wrap:wrap; gap:4px; max-height:190px; overflow-y:auto; }
  .results a { font-size:26px; line-height:1; padding:7px; border-radius:7px; color:var(--ctp-text); text-decoration:none; }
  .results a:hover { background:var(--ctp-surface0); color:var(--ctp-mauve); }
  .group { display:flex; gap:10px; margin-bottom:8px; }
  .group small { width:18px; flex-shrink:0; padding-top:9px; text-align:right; color:var(--ctp-overlay2); }
  .group div { display:flex; flex-wrap:wrap; gap:4px; }
  .part { min-width:36px; height:36px; padding:0 6px; font-size:18px; background:var(--ctp-mantle); color:var(--ctp-text); border:1px solid var(--ctp-surface0); border-radius:7px; cursor:pointer; }
  .part:hover:not(:disabled) { border-color:var(--ctp-mauve); }
  .part.on { background:var(--ctp-mauve); color:var(--ctp-base); }
  .part:disabled { opacity:.22; cursor:default; }
</style>
