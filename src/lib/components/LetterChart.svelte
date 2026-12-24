<script lang="ts">
  // A table of syllables with their parts at the top and on the left: 가 is ㄱ + ㅏ
  import type { Letter, LetterTable } from '#lib/languages/writing.ts';

  let { table, chosen, quiz, pick, say, font, label }: {
    table: LetterTable; chosen: Letter | null; quiz: boolean; pick: (l: Letter) => void; say: (text: string) => void;
    font: (text: string) => string; label: (l: Letter, hidden: boolean) => string;
  } = $props();
  const columns = $derived(table.heads!.columns), rows = $derived(table.heads!.rows);
  const at = $derived(chosen ? table.letters.indexOf(chosen) : -1);
  const made = $derived([rows[Math.floor(at / columns.length)], columns[at % columns.length]].filter((part) => part !== '–').join(' + '));
  let other = $state.raw<{ of: Letter; word: string } | null>(null); // the same syllable in another tone
  const word = $derived(other && other.of === chosen ? other.word : chosen?.word);

  function choose(l: Letter) { other = null; pick(l); }
  function tone(of: Letter, word: string) { other = { of, word }; say(word); }
</script>

<div>
  <p class="picked" aria-live="polite">
    {#if chosen && at >= 0}
      <span class="big {font(chosen.letter)}">{chosen.letter}</span> <small>{made}</small>
      {#if chosen.tones}
        <span class="tones">{#each chosen.tones as t}
          <button class={{ on: t.word && t.word === word }} disabled={!t.word} aria-label={t.word ? `${t.sound}, ${t.word}` : `${t.sound}: no common character`} onclick={() => tone(chosen, t.word)}>
            <span class="own">{t.sound}</span> <span class="jp">{t.word || '–'}</span>
          </button>
        {/each}</span>
      {/if}
      {#if word === chosen.word}
        {#if word && !chosen.tones}<span class="big {font(word)}">{word}</span>{/if}
        <span>{chosen.meaning ?? chosen.sound}</span>
      {/if}
      {#if word}<a href="/dictionary?q={encodeURIComponent(word)}">Look up <span class="jp">{word}</span></a>{/if}
    {:else}<small>Press one to hear it{table.letters.some((l) => l?.tones) ? ', and then its tones here' : ''}.</small>{/if}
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
                  <button class={{ on: chosen === l }} aria-label={label(l, hidden)} onclick={() => choose(l)}><span class={font(l.letter)}>{l.letter}</span><small class={[font(l.sound), { hidden }]}>{l.sound}</small></button>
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
  .picked { position:sticky; top:0; z-index:2; display:flex; flex-wrap:wrap; align-items:center; gap:4px 10px; min-height:46px; margin:0 0 6px; padding:5px 12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:9px; }
  .big { font-size:24px; line-height:1.4; color:var(--ctp-text); }
  .own, th { font-family:"Segoe UI", -apple-system, Roboto, Arial, sans-serif; }
  .tones { display:flex; flex-wrap:wrap; gap:5px; }
  .hidden { opacity:0; }
  a { color:var(--ctp-blue); font-size:14px; }
  .scroll { overflow-x:auto; }
  table { width:100%; border-collapse:separate; border-spacing:2px; }
  .wide { min-width:720px; }
  th { padding:4px 2px; font-size:15px; font-weight:600; color:var(--ctp-subtext0); }
  th[scope=row] { position:sticky; left:0; min-width:22px; background:var(--ctp-base); }
  td { padding:0; }
  button { font:inherit; font-size:16px; line-height:1.3; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:6px; color:var(--ctp-text); cursor:pointer; }
  button:hover:not(:disabled), .on { border-color:var(--ctp-mauve); }
  button:disabled { color:var(--ctp-overlay2); cursor:default; }
  td button { display:flex; flex-direction:column; align-items:center; width:100%; min-width:29px; min-height:44px; padding:3px 1px; }
  .tones button { padding:4px 9px; background:var(--ctp-base); }
  td small { font-size:12px; }
  @media (max-width: 480px) { table { border-spacing:1px; } td small { font-size:11px; } .tones button { padding:7px 7px; } }
</style>
