<script lang="ts">
  // The letters of a language with their sounds. Each language lists its own in src/lib/languages.
  import { play } from '#lib/audio.ts';
  import type { Letter, Writing } from '#lib/languages/writing.ts';
  import LetterChart from './LetterChart.svelte';
  import Strokes from './Strokes.svelte';

  let { writing, lang }: { writing: Writing; lang: string } = $props();
  let script = $state(0);
  let quiz = $state(false);
  let chosen: Letter | null = $state.raw(null); // raw: compared with the letters themselves
  let error = $state('');

  const label = (l: Letter, hidden: boolean) => write(l.letter) + (hidden ? '' : `: ${l.sound}`) + [l.word, l.name, l.meaning].filter(Boolean).map((x) => `, ${x}`).join('');
  // Kana and characters have a font of their own. The usual ones put a stress mark or tone beside its letter: вода́
  const font = (text: string) => (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(text) ? 'jp' : 'own');
  const write = $derived(writing.scripts?.[script].write ?? ((s: string) => s));
  const drawn = $derived(write((chosen ?? writing.tables[0].letters[0])!.letter));

  function say(text: string) {
    error = '';
    play(text, lang).catch(() => { error = `No ${lang} voice is available on this device.`; });
  }
  function pick(l: Letter) {
    chosen = l;
    say(l.word?.replace(/\u0301/g, '') ?? l.name ?? write(l.letter).split(' ')[0]); // a stress mark isn't part of the word: вода́
  }
</script>

<div class="panel-page">
  <h1>{writing.title}</h1>
  <div class="actions top">
    {#each writing.scripts ?? [] as s, i}<button class={['btn', { primary: script === i }]} aria-pressed={script === i} onclick={() => script = i}>{s.name}</button>{/each}
    <button class="btn" aria-pressed={quiz} onclick={() => quiz = !quiz}>{quiz ? 'Show' : 'Hide'} the sounds</button>
  </div>
  {#if writing.intro}<p>{writing.intro}{quiz ? ' The sound shows once you press it.' : ''}</p>{/if}
  {#if error}<p class="notice bad" role="alert">{error}</p>{/if}
  {#if writing.strokes}
    <section class="drawing">{#each [...drawn] as c}<Strokes char={c} {lang} size={110} compact />{/each}</section>
  {/if}
  {#if writing.tables.length > 3}
    <nav class="jump" aria-label="On this page">{#each writing.tables as t, i}<a href="#part-{i}">{t.title}</a>{/each}</nav>
  {/if}
  {#each writing.tables as t, n}
    <h2 id="part-{n}">{t.title}</h2>
    {#if t.about}<p class="about">{t.about}</p>{/if}
    {#if t.heads}<LetterChart table={t} {chosen} {quiz} {pick} {say} {font} {label} />
    {:else}
      <div class={['table', { grid: t.columns, compact: t.compact }]} style:grid-template-columns={t.columns ? `repeat(${t.columns}, 1fr)` : undefined}>
        {#each t.letters as l}
          {#if l}
            {const hidden = $derived(quiz && chosen !== l)}
            <button class={{ on: chosen === l }} aria-label={label(l, hidden)} onclick={() => pick(l)}>
              <span class={['letter', font(l.letter), { long: l.letter.length > 5 }]}>{write(l.letter)}</span>
              {#if l.name}<span class="name own">{l.name}</span>{/if}
              <small class={['sound', { hidden }]}>{l.sound}</small>
              {#if l.word}<span class="example"><span class={font(l.word)}>{l.word}</span>{#if l.meaning}{' '}<small>{l.meaning}</small>{/if}</span>{/if}
            </button>
          {:else}<span></span>{/if}
        {/each}
      </div>
    {/if}
  {/each}
</div>

<style>
  .top { margin:0 0 12px; }
  .drawing { position:sticky; top:0; z-index:2; padding:10px; display:flex; flex-wrap:wrap; justify-content:center; gap:16px; }
  h2 { scroll-margin-top:8px; font-size:15px; margin:18px 0 8px; color:var(--ctp-text); }
  .about { margin:-4px 0 8px; font-size:14px; }
  .table { display:grid; gap:8px; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); }
  .table button { display:flex; flex-direction:column; align-items:flex-start; gap:2px; padding:10px 12px; text-align:left; font:inherit; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:9px; color:var(--ctp-text); cursor:pointer; }
  .table button:hover, .table .on { border-color:var(--ctp-mauve); }
  .letter { font-size:26px; line-height:1.3; }
  .letter.long { font-size:18px; line-height:1.9; }
  .own { font-family:"Segoe UI", -apple-system, Roboto, Arial, sans-serif; }
  .sound { color:var(--ctp-subtext0); }
  .hidden { opacity:0; }
  .example { margin-top:auto; padding-top:4px; }
  .example small { color:var(--ctp-overlay2); }
  .grid { gap:6px; }
  .jump { display:flex; flex-wrap:wrap; gap:4px 14px; margin:12px 0 0; font-size:14px; }
  .jump a { padding:3px 0; color:var(--ctp-blue); }
  .compact { grid-template-columns:repeat(auto-fill, minmax(96px, 1fr)); }
  .compact button { gap:0; padding:8px 10px; }
  .name { font-size:15px; }
  @media (max-width: 480px) { .table:not(.grid) { grid-template-columns:repeat(2, 1fr); } .table:not(.grid) button { padding:9px 10px; } }
</style>
