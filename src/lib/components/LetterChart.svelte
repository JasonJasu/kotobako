<script lang="ts">
  // A table of syllables with their parts at the top and on the left: 가 is ㄱ + ㅏ
  import type { Letter, LetterTable } from '#lib/languages/writing.ts';

  let { table, chosen, quiz, pick, font, label }: {
    table: LetterTable; chosen: Letter | null; quiz: boolean; pick: (l: Letter) => void; font: (text: string) => string; label: (l: Letter, hidden: boolean) => string;
  } = $props();
  const columns = $derived(table.heads!.columns), rows = $derived(table.heads!.rows);
  const at = $derived(chosen ? table.letters.indexOf(chosen) : -1);
  const made = $derived([rows[Math.floor(at / columns.length)], columns[at % columns.length]].filter((part) => part !== '–').join(' + '));
</script>

<div>
  <p class="picked" aria-live="polite">
    {#if chosen && at >= 0}
      <span class="big {font(chosen.letter)}">{chosen.letter}</span>
      {#if chosen.word}<span class="big {font(chosen.word)}">{chosen.word}</span>{/if}
      <span>{chosen.meaning ?? chosen.sound}</span> <small>{made}</small>
    {:else}<small>Press one to hear it.</small>{/if}
  </p>
  <div class="scroll">
    <table class={{ wide: columns.length > 10 }}>
      <thead><tr><td></td>{#each columns as c}<th scope="col">{c}</th>{/each}</tr></thead>
      <tbody>
        {#each rows as r, i}
          <tr>
            <th scope="row">{r}</th>
            {#each table.letters.slice(i * columns.length, (i + 1) * columns.length) as l}
              <td>
                {#if l}
                  {const hidden = $derived(quiz && chosen !== l)}
                  <button class={{ on: chosen === l }} aria-label={label(l, hidden)} onclick={() => pick(l)}><span class={font(l.letter)}>{l.letter}</span><small class={[font(l.sound), { hidden }]}>{l.sound}</small></button>
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .picked { position:sticky; top:0; z-index:2; display:flex; flex-wrap:wrap; align-items:center; gap:0 10px; min-height:46px; margin:0 0 6px; padding:4px 12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:9px; }
  .big { font-size:24px; line-height:1.4; color:var(--ctp-text); }
  .own, th { font-family:"Segoe UI", -apple-system, Roboto, Arial, sans-serif; }
  .hidden { opacity:0; }
  .scroll { overflow-x:auto; }
  table { width:100%; border-collapse:separate; border-spacing:2px; }
  .wide { min-width:720px; }
  th { padding:4px 2px; font-size:15px; font-weight:600; color:var(--ctp-subtext0); }
  th[scope=row] { position:sticky; left:0; min-width:22px; background:var(--ctp-base); }
  td { padding:0; }
  button { display:flex; flex-direction:column; align-items:center; width:100%; min-width:29px; min-height:44px; padding:3px 1px; font:inherit; font-size:16px; line-height:1.3; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:6px; color:var(--ctp-text); cursor:pointer; }
  button:hover, .on { border-color:var(--ctp-mauve); }
  button small { font-size:12px; }
  @media (max-width: 480px) { table { border-spacing:1px; } button small { font-size:11px; } }
</style>
