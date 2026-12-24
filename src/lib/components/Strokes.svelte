<script lang="ts">
  // Draws a character stroke by stroke. `compact` leaves out the buttons: pressing the drawing repeats it.
  import { api } from '#lib/api.ts';

  let { char, lang, size = 180, compact = false }: { char: string; lang: string; size?: number; compact?: boolean } = $props();
  type Stroke = string | { shape: string; line: string }; // a line, or a brush stroke with the line that the brush follows
  const id = $props.id();
  let paths: Stroke[] = $state([]);
  let error = $state('');
  let run = $state(0);
  let numbers = $state(false);

  $effect(() => {
    const wanted = char, from = lang;
    paths = []; error = '';
    api(`/api/strokes?char=${encodeURIComponent(wanted)}&lang=${from}`)
      .then((p) => { if (wanted === char) { paths = p; run++; } })
      .catch((e) => { if (wanted === char) error = e.message; });
  });
  const start = (s: Stroke) => ((typeof s === 'string' ? s : s.line).match(/-?[\d.]+/g) ?? []).slice(0, 2).map(Number);
</script>

{#if paths.length}
  <div class="strokes">
    <button class="drawing" title="Draw again" aria-label="Draw {char} again" onclick={() => run++}><svg viewBox="0 0 109 109" width={size} height={size} role="img" aria-label="Stroke order of {char}, {paths.length} strokes">
      <path class="guide" d="M54.5 0V109M0 54.5H109" />
      {#each paths as s}{#if typeof s === 'string'}<path class="faint" d={s} />{:else}<path class="faint shape" d={s.shape} />{/if}{/each}
      {#key run}
        {#each paths as s, i}
          {#if typeof s === 'string'}<path class="ink" d={s} pathLength="1" style="animation-delay:{i * 0.55}s" />
          {:else}
            <clipPath id="{id}-{i}"><path d={s.shape} /></clipPath>
            <path class="ink brush" d={s.line} pathLength="1" clip-path="url(#{id}-{i})" style="animation-delay:{i * 0.55}s" />
            <path class="done" d={s.shape} style="animation-delay:{i * 0.55 + 0.45}s" />
          {/if}
        {/each}
      {/key}
      {#if numbers}{#each paths as d, i}{const [x, y] = $derived(start(d))}<text x={Math.max(1, x - 7)} y={Math.max(7, y + 1)}>{i + 1}</text>{/each}{/if}
    </svg></button>
    {#if !compact}<div class="actions">
      <button class="btn" onclick={() => run++}>▶ Draw again</button>
      <button class="btn" aria-pressed={numbers} onclick={() => numbers = !numbers}>{numbers ? 'Hide' : 'Show'} numbers</button>
    </div>{/if}
  </div>
{:else if error}<p><small>{error}</small></p>{/if}

<style>
  .strokes { display:flex; flex-direction:column; align-items:center; gap:8px; }
  .actions { margin:0; }
  .drawing { padding:0; background:none; border:none; cursor:pointer; line-height:0; }
  svg { background:var(--ctp-base); border:1px solid var(--ctp-surface1); border-radius:10px; }
  path { fill:none; stroke-linecap:round; stroke-linejoin:round; stroke-width:4; }
  .guide { stroke:var(--ctp-surface0); stroke-width:.7; stroke-dasharray:3; }
  .faint { stroke:var(--ctp-surface0); }
  .ink { stroke:var(--ctp-mauve); stroke-dasharray:1; stroke-dashoffset:1; opacity:0; animation:draw .5s ease-in-out forwards; }
  .shape { fill:var(--ctp-surface0); stroke:none; }
  .brush { stroke-width:20; }
  .done { fill:var(--ctp-mauve); stroke:none; opacity:0; animation:show .1s forwards; }
  text { font-size:8px; font-weight:600; fill:var(--ctp-peach); stroke:var(--ctp-base); stroke-width:2.2; stroke-linejoin:round; paint-order:stroke; }
  @keyframes draw { from { stroke-dashoffset:1; opacity:1; } to { stroke-dashoffset:0; opacity:1; } }
  @keyframes show { to { opacity:1; } }
  @media (prefers-reduced-motion:reduce) { .ink, .done { animation:none; stroke-dashoffset:0; opacity:1; } }
</style>
