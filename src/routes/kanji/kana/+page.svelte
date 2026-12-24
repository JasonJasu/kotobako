<script lang="ts">
  import { play } from '#lib/audio.ts';
  import Strokes from '#lib/components/Strokes.svelte';
  import { toKatakana } from '#lib/languages/japanese/romaji.ts';

  // Rows of kana=romaji; - leaves a gap
  const TABLES: [string, number, string][] = [
    ['Basic', 5, 'あ=a い=i う=u え=e お=o か=ka き=ki く=ku け=ke こ=ko さ=sa し=shi す=su せ=se そ=so た=ta ち=chi つ=tsu て=te と=to な=na に=ni ぬ=nu ね=ne の=no は=ha ひ=hi ふ=fu へ=he ほ=ho ま=ma み=mi む=mu め=me も=mo や=ya - ゆ=yu - よ=yo ら=ra り=ri る=ru れ=re ろ=ro わ=wa - - - を=o ん=n'],
    ['With ゛ and ゜', 5, 'が=ga ぎ=gi ぐ=gu げ=ge ご=go ざ=za じ=ji ず=zu ぜ=ze ぞ=zo だ=da ぢ=ji づ=zu で=de ど=do ば=ba び=bi ぶ=bu べ=be ぼ=bo ぱ=pa ぴ=pi ぷ=pu ぺ=pe ぽ=po'],
    ['With small ゃ ゅ ょ', 3, 'きゃ=kya きゅ=kyu きょ=kyo しゃ=sha しゅ=shu しょ=sho ちゃ=cha ちゅ=chu ちょ=cho にゃ=nya にゅ=nyu にょ=nyo ひゃ=hya ひゅ=hyu ひょ=hyo みゃ=mya みゅ=myu みょ=myo りゃ=rya りゅ=ryu りょ=ryo ぎゃ=gya ぎゅ=gyu ぎょ=gyo じゃ=ja じゅ=ju じょ=jo びゃ=bya びゅ=byu びょ=byo ぴゃ=pya ぴゅ=pyu ぴょ=pyo'],
  ];
  const tables = TABLES.map(([title, columns, cells]) => ({ title, columns, cells: cells.split(' ').map((c) => (c === '-' ? null : c.split('='))) }));
  let katakana = $state(false);
  let quiz = $state(false);
  let chosen = $state('あ');
  const show = (kana: string) => (katakana ? toKatakana(kana) : kana);

  function pick(kana: string) {
    chosen = kana;
    play(show(kana), 'Japanese').catch(() => {});
  }
</script>

<div class="panel-page">
  <h1>Kana tables</h1>
  <div class="actions top">
    <button class={['btn', { primary: !katakana }]} aria-pressed={!katakana} onclick={() => katakana = false}>Hiragana</button>
    <button class={['btn', { primary: katakana }]} aria-pressed={katakana} onclick={() => katakana = true}>Katakana</button>
    <button class="btn" aria-pressed={quiz} onclick={() => quiz = !quiz}>{quiz ? 'Show' : 'Hide'} the romaji</button>
  </div>
  <p>Press a character to hear it and see how it's written.</p>
  <section class="writing">
    {#each [...show(chosen)] as c}<Strokes char={c} size={110} compact />{/each}
  </section>
  {#each tables as t}
    <h2>{t.title}</h2>
    <div class="table" style="grid-template-columns:repeat({t.columns}, 1fr)">
      {#each t.cells as c}
        {#if c}<button class={{ on: chosen === c[0] }} aria-label="{show(c[0])}, {c[1]}" onclick={() => pick(c[0])}><span class="jp">{show(c[0])}</span><small class={{ quiz }}>{c[1]}</small></button>
        {:else}<span></span>{/if}
      {/each}
    </div>
  {/each}
</div>

<style>
  .top { margin:0 0 12px; }
  .writing { position:sticky; top:0; z-index:2; padding:10px !important; display:flex; flex-wrap:wrap; justify-content:center; gap:16px; }
  h2 { font-size:15px; margin:18px 0 8px; color:var(--ctp-text); }
  .table { display:grid; gap:6px; }
  .table button { display:flex; flex-direction:column; align-items:center; padding:8px 2px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface0); border-radius:9px; color:var(--ctp-text); cursor:pointer; }
  .table button:hover, .on { border-color:var(--ctp-mauve) !important; }
  .jp { font-size:26px; line-height:1.3; }
  small { color:var(--ctp-overlay2); }
  .quiz { opacity:0; }
  .table button:hover .quiz { opacity:1; }
</style>
