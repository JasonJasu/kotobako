<script lang="ts">
  // One value per day. Hover or tap a day for its numbers; the same data is available as a table.
  let { data, unit }: { data: { day: string; total: number; note?: string }[]; unit: string } = $props();

  let active: number | null = $state(null);
  const top = $derived.by(() => {
    const max = Math.max(4, ...data.map((d) => d.total));
    const step = 10 ** Math.floor(Math.log10(max));
    const rounded = [1, 2, 4, 5, 10].map((m) => m * step).find((n) => n >= max)!;
    return rounded % 2 ? rounded + 1 : rounded; // keeps the middle line a whole number
  });
  const date = (day: string, long = false) =>
    new Date(day + 'T12:00').toLocaleDateString(undefined, long ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
  const every = $derived(Math.ceil(data.length / 5));
</script>

<figure>
  <div class="plot" role="img" aria-label="{unit} per day, {data.reduce((n, d) => n + d.total, 0)} in total" onpointerleave={() => active = null}>
    {#each [top, top / 2, 0] as v}<div class="line" style="bottom:{(v / top) * 100}%"><span>{v}</span></div>{/each}
    <div class="bars">
      {#each data as d, i}
        <div class={['col', { on: active === i }]} role="presentation" onpointerenter={() => active = i} onpointerdown={() => active = i}>
          <div class="bar" style="height:{(d.total / top) * 100}%"></div>
        </div>
      {/each}
    </div>
    {#if active !== null}
      {const d = $derived(data[active])}
      <div class={['tip', { left: active > data.length / 2 }]} style="left:{((active + 0.5) / data.length) * 100}%">
        <strong>{d.total} {unit}</strong><br>{date(d.day, true)}{#if d.note && d.total}<br>{d.note}{/if}
      </div>
    {/if}
  </div>
  <div class="axis" aria-hidden="true">
    {#each data as d, i}{#if i % every === 0}<span style="left:{((i + 0.5) / data.length) * 100}%">{date(d.day)}</span>{/if}{/each}
  </div>
  <details><summary>Show as table</summary>
    <table><thead><tr><th>Day</th><th>{unit}</th></tr></thead>
      <tbody>{#each data as d}<tr><td>{date(d.day, true)}</td><td>{d.total}{d.note && d.total ? ` (${d.note})` : ''}</td></tr>{/each}</tbody></table>
  </details>
</figure>

<style>
  .plot { position:relative; height:150px; margin-left:32px; }
  .line { position:absolute; left:0; right:0; border-top:1px solid var(--ctp-surface0); }
  .line span { position:absolute; right:100%; top:-8px; margin-right:8px; font-size:13px; line-height:16px; color:var(--ctp-overlay2); }
  .bars { position:absolute; inset:0; display:flex; }
  .col { flex:1; display:flex; align-items:flex-end; justify-content:center; padding:0 1px; min-width:0; }
  .bar { width:100%; max-width:24px; background:var(--ctp-blue); border-radius:4px 4px 0 0; }
  .col.on .bar { background:var(--ctp-text); }
  .tip { position:absolute; top:0; margin-left:8px; padding:6px 10px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:8px; font-size:13px; line-height:1.5; color:var(--ctp-text); white-space:nowrap; pointer-events:none; z-index:2; }
  .tip.left { transform:translateX(-100%); margin-left:-8px; }
  .axis { position:relative; height:20px; margin:6px 0 0 32px; font-size:13px; color:var(--ctp-overlay2); }
  .axis span { position:absolute; transform:translateX(-50%); white-space:nowrap; }
  details { margin-top:8px; font-size:13px; color:var(--ctp-overlay2); }
  summary { cursor:pointer; }
  table { margin-top:6px; border-collapse:collapse; }
  th, td { text-align:left; padding:2px 16px 2px 0; }
</style>
