<script lang="ts">
  import { getContext } from 'svelte';
  import HoverAudio from './HoverAudio.svelte';
  import Pitch from './Pitch.svelte';
  import Sentence from './Sentence.svelte';
  import { alsoAccepted, isCorrect, missingAccents } from '#lib/answer.ts';
  import { language } from '#lib/languages/index.ts';
  import { tokenize } from '#lib/tokenize.ts';
  import { AGAIN, HARD, GOOD, EASY, intervalLabel, type Quality } from '#lib/srs.ts';

  let { card, height, mode, flipped = $bindable(false), active, marked, showReading, furigana, explain, practice, hint, onreview, onhint, onedit, onlookup }: {
    card: any; height: number; mode: string; flipped?: boolean; active: boolean; marked: boolean; showReading: boolean; furigana: boolean; explain: boolean; practice: boolean;
    hint?: string; onreview: (q: Quality) => void; onhint: () => void; onedit: (note: boolean) => void; onlookup: (e: MouseEvent, word: string) => void;
  } = $props();

  const app: any = getContext('app');
  const GRADES: [Quality, string, string][] = [[AGAIN, 'Again', 'again'], [HARD, 'Hard', 'hard'], [GOOD, 'Good', 'good'], [EASY, 'Easy', 'easy']];
  const COLORS: Record<string, string> = {
    noun: 'blue', verb: 'maroon', adjective: 'green', adverb: 'yellow', expression: 'mauve',
    grammar: 'teal',
    beginner: 'green', intermediate: 'peach', advanced: 'red', common: 'green', sometimes: 'yellow', rare: 'red'
  };
  const color = (key: string) => `var(--ctp-${COLORS[key] ?? 'subtext0'})`;
  const examples = $derived(card.examples.slice(0, 2).map((e: string, i: number) => {
    const [text, en] = e.split('\n');
    return { en, tokens: card.sentences?.[i] ?? tokenize(text, card.language, card.word, card.words) };
  }));
  const about = $derived(language(card.language));
  const labels = $derived(about.cardLabels ?? { meaning: 'Meaning', explanation: 'Explanation', examples: 'Examples' });
  // Definitions are in English, so only text in the card's own script can be looked up
  const meaning = $derived(!about.pieces && !about.explainsItself
    ? [{ t: card.meaning ?? '', click: false }] : tokenize(card.meaning ?? '', card.language, card.word, card.words));

  // How this card is asked. Cards without a usable sentence or meaning fall back to a simpler question.
  const HAN = /\p{Script=Han}/u;
  const gloss = $derived(card.translation || card.meaning);
  const ask = $derived(mode === 'cloze' && card.cloze ? 'cloze' : ['reverse', 'cloze', 'type'].includes(mode) && !gloss ? 'flip' : mode === 'cloze' ? 'reverse' : mode);
  const wantsReading = $derived(ask === 'type' && about.readings && HAN.test(card.word) && !!card.reading);
  const typed = $derived(ask === 'cloze' || ask === 'type');
  const accepted: string[] = $derived(ask === 'cloze' ? [...card.cloze.answers, ...alsoAccepted(card)] : wantsReading ? [card.reading, ...alsoAccepted(card)] : [card.word, card.reading ?? '']);
  let answer = $state('');
  let verdict: boolean | null = $state(null);
  let spelling: string | null = $state(null); // the right one, if accents were left out
  let input: HTMLInputElement | undefined = $state();
  function check(e: SubmitEvent) {
    e.preventDefault();
    if (answer.trim()) {
      verdict = isCorrect(answer, accepted, card.language);
      spelling = missingAccents(answer, accepted, card.language);
    }
    flipped = true;
  }
  $effect(() => {
    // Ready to type straight away, without popping up a phone's keyboard
    if (active && typed && !flipped && input && document.activeElement === document.body && matchMedia('(hover: hover)').matches) input.focus();
  });

  let audio: HoverAudio | undefined = $state();
  export function play() { audio?.play(); }

  // Swiping
  let dx = $state(0);
  let startX: number | null = null;
  let moved = false;
  function down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button, input, a, .word-tok')) return;
    startX = e.clientX; moved = false;
  }
  function move(e: PointerEvent) {
    if (startX === null) return;
    dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) {
      moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  }
  function up() {
    if (startX === null) return;
    startX = null;
    if (Math.abs(dx) > 80) onreview(dx > 0 ? GOOD : AGAIN);
    dx = 0;
  }
  function flip() { if (!moved && !typed) flipped = true; }

  const swipeStyle = $derived(Math.abs(dx) < 4 ? '' :
    `transform:translateX(${dx}px) rotate(${dx * 0.04}deg);opacity:${Math.max(0.2, 1 - Math.abs(dx) / 300)};transition:none`);
</script>

{#snippet notThese()}
  {#if card.other_cards?.length}<div class="ask">not <span class="jp">{card.other_cards.join('、')}</span> (another card)</div>{/if}
{/snippet}

<div class={['card-wrap', { selected: marked }]} style="{swipeStyle};height:{height}px" role="group" aria-label="Flashcard {flipped ? card.word : ''}"
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={() => { startX = null; dx = 0; }}>
  {#if dx > 30}<div class="swipe-ind r">✓ Good</div>{/if}
  {#if dx < -30}<div class="swipe-ind l">✗ Again</div>{/if}
  {#if card.is_discovery}<div class="disc-badge" title="Found with Discover">✦</div>{/if}
  <div class="freq-stripe" style="background:{color(card.frequency_hint)}"></div>

  <div class="card-scene" style="height:{height}px">
    <div class={['card-3d preserve-3d', { flipped }]} style="height:{height}px">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (only focusable when it is a button) -->
      <div class="card-face card-front backface-hidden" inert={flipped} role={typed ? 'group' : 'button'} tabindex={typed ? -1 : 0} aria-label={typed ? 'Question' : 'Show answer'}
        onclick={flip} onkeydown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); flipped = true; } }}>
        <div class="cf-top">
          <span class="lang-tag" style="color:{color(card.difficulty_hint)}">{card.language}</span>
          {#if card.word_class && card.word_class !== 'other'}<span class="pos-tag" style="color:{color(card.word_class)}">{card.word_class}</span>{/if}
          {#if card.learning}<span class="pos-tag">again</span>{:else if card.last_quality < 0}<span class="pos-tag">new</span>{/if}
        </div>
        <div class="cf-center">
          {#if ask === 'flip'}
            <HoverAudio bind:this={audio} word={card.word} lang={card.language} reading={card.reading ?? ''} button>
              <div class="front-word jp">{card.word}</div>
            </HoverAudio>
            {#if showReading && card.reading}<div class="front-reading jp">{card.reading}</div>{:else}{@render notThese()}{/if}
          {:else if ask === 'listen'}
            <HoverAudio bind:this={audio} word={card.word} lang={card.language} reading={card.reading ?? ''} button><span class="ask">Listen, then recall the word</span></HoverAudio>
          {:else if ask === 'cloze'}
            <div class="front-sentence jp">{card.cloze.before}<span class="blank"></span>{card.cloze.after}</div>
            <div class="ask">{card.cloze.en || gloss}</div>
          {:else if wantsReading}
            <div class="front-word jp">{card.word}</div>
            <div class="ask">How is it read?</div>
            {@render notThese()}
          {:else}
            <div class="front-gloss">{gloss}</div>
          {/if}
          {#if typed}
            <form class="answer" onsubmit={check}>
              <input bind:this={input} bind:value={answer} class="jp" aria-label="Your answer" placeholder={about.answerHint ?? 'your answer'} autocomplete="off" autocapitalize="off" spellcheck="false" />
              <button aria-label="Check">↵</button>
            </form>
          {/if}
        </div>
        <div class="cf-bot">{#if typed}<button class="flip-cue show" onclick={() => flipped = true}>show answer</button>{:else}<span class="flip-cue">tap to reveal</span>{/if}</div>
      </div>

      <div class="card-face card-back backface-hidden rotate-y-180" inert={!flipped}>
        <div class="cb-inner">
          <div class="cb-hdr">
            <div class="cb-word-wrap">
              <div class="cb-word jp">
                <HoverAudio word={card.word} lang={card.language} reading={card.reading ?? ''} button>{card.word}</HoverAudio>
              </div>
              {#if card.reading}<div class="cb-reading jp"><Pitch reading={card.reading} accents={card.pitch} /></div>{/if}
              {#if card.also_read?.length}<div class="cb-also">also read <span class="jp">{card.also_read.join('、')}</span></div>{/if}
              {#if verdict !== null}<div class={['verdict', { ok: verdict }]} role="status">{verdict ? '✓ Correct' : '✗ You typed'}{#if spelling}, spelled <span class="jp">{spelling}</span>{/if}{#if !verdict}{' '}<span class="jp">{answer}</span>{#if ask === 'cloze'}, the sentence has <span class="jp">{card.cloze.answers[0]}</span>{/if}{/if}</div>{/if}
            </div>
            {#if about.characters && HAN.test(card.word)}
              <div class="kanji-links jp">{#each new Set<string>(card.word.match(/\p{Script=Han}/gu)) as k}<a href="/writing/{k}" title="About {k}">{k}</a>{/each}</div>
            {/if}
          </div>
          <div class="cb-body">
            <div class="meaning-sect">
              <div class="sect-lbl" style="color:var(--ctp-mauve)">{labels.meaning}</div>
              <div class="meaning-text jp"><Sentence tokens={meaning} lang={card.language} {furigana} onword={onlookup} /></div>
              {#if card.translation && !card.meaning?.includes(card.translation)}<div class="ex-en">{card.translation}</div>{/if}
            </div>
            {#if explain && card.explanations?.length}
              <div class="meaning-sect">
                <div class="sect-lbl" style="color:var(--ctp-teal)">{labels.explanation}</div>
                {#each card.explanations.slice(0, 2) as e}
                  <div class="ex-text jp">{#if e.label}<small class="explain-lbl">{e.label}</small>{/if}<Sentence tokens={e.tokens} lang={card.language} {furigana} onword={onlookup} /></div>
                {/each}
              </div>
            {/if}
            {#if hint}<div class="mnem-sect"><span class="mnem-ic">💡</span><span class="mnem-txt">{hint}</span></div>{/if}
            {#if card.notes}<div class="mnem-sect note"><span class="mnem-ic" aria-hidden="true">✎</span><span class="mnem-txt jp"><span class="sr-only">My note: </span>{card.notes}</span></div>{/if}
            {#if examples.length}
              <div class="ex-sect">
                <div class="sect-lbl" style="color:var(--ctp-blue)">{labels.examples}</div>
                {#each examples as ex}
                  <div class="ex-line"><span class="ex-dash">—</span>
                    <span class="ex-text jp"><Sentence tokens={ex.tokens} lang={card.language} {furigana} onword={onlookup} />{#if ex.en}<span class="ex-en">{ex.en}</span>{/if}</span>
                  </div>
                {/each}
              </div>
            {/if}
          </div>
          <div class="easier-row">
            {#if !hint && card.language === 'Japanese' && /[\u4E00-\u9FFF]/.test(card.word)}<button class="easier-btn" onclick={onhint}>Kanji hint</button>{/if}
            {#if !app.preview}
              {#if !card.notes}<button class="easier-btn" onclick={() => onedit(true)}>Add note</button>{/if}
              <button class="easier-btn" onclick={() => onedit(false)}>Edit</button>
            {/if}
          </div>
          <div class="rev-btns">
            {#each GRADES as [quality, label, cls], i}
              <button class="rb {cls}" title="Shortcut: {i + 1}" onclick={() => onreview(quality)}>
                <span>{label}</span><span class="ri">{practice ? 'practice' : intervalLabel(card, quality)}</span>
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
.card-wrap { position:relative; cursor:grab; user-select:none; touch-action:pan-y; }
.card-wrap:active { cursor:grabbing; }
.swipe-ind { position:absolute; top:8px; z-index:20; pointer-events:none; padding:2px 9px; border-radius:20px; font-size:11px; font-weight:700; }
.swipe-ind.r { right:8px; background:rgba(166,227,161,.2); color:var(--ctp-green); border:1px solid rgba(166,227,161,.4); }
.swipe-ind.l { left:8px;  background:rgba(243,139,168,.2); color:var(--ctp-red);   border:1px solid rgba(243,139,168,.4); }
.disc-badge { position:absolute; top:-6px; right:9px; z-index:10; padding:1px 7px; background:var(--ctp-lavender); border-radius:10px; font-size:12px; font-weight:800; color:var(--ctp-crust); letter-spacing:.07em; }
.freq-stripe { position:absolute; bottom:0; left:12px; right:12px; height:3px; border-radius:2px; z-index:10; opacity:.6; }
.card-scene { perspective:1100px; position:relative; }
.card-3d { position:relative; width:100%; transition:transform .45s cubic-bezier(0.23,1,0.32,1); }
.card-3d.flipped { transform:rotateY(180deg); }
.card-face { position:absolute; inset:0; border-radius:12px; overflow:hidden; }
.card-front { display:flex; flex-direction:column; padding:12px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); cursor:pointer; }
.cf-top { display:flex; align-items:center; gap:5px; }
.lang-tag { font-size:12px; font-weight:700; }
.pos-tag  { font-size:12px; padding:1px 5px; background:var(--ctp-surface0); border-radius:4px; }
.interval-tag { margin-left:auto; font-size:12px; color:var(--ctp-subtext0); }
.cf-center { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:safe center; gap:6px; } /* safe: a long sentence scrolls instead of losing its top */
.front-word { font-size:clamp(28px,4.5vw,52px); color:var(--ctp-text); line-height:1.1; text-align:center; }
.front-reading { font-size:16px; color:var(--ctp-blue); letter-spacing:.02em; }
.cf-bot { display:flex; justify-content:center; padding-top:4px; }
.flip-cue { font-size:13px; color:var(--ctp-subtext0); letter-spacing:.06em; }
.card-back { background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); }
.cb-inner { display:flex; flex-direction:column; height:100%; }
.cb-hdr { display:flex; justify-content:space-between; align-items:flex-start; padding:9px 11px 7px; border-bottom:1px solid var(--ctp-surface0); background:var(--ctp-mantle); flex-shrink:0; }
.cb-word-wrap { display:flex; flex-direction:column; gap:1px; cursor:default; }
.cb-word { font-size:26px; color:var(--ctp-text); line-height:1.2; display:inline-flex; align-items:center; gap:5px; }
.cb-also { font-size:13px; color:var(--ctp-subtext0); }
.cb-reading { font-size:15px; color:var(--ctp-blue); }
.cb-body { flex:1; overflow-y:auto; padding:8px 10px; display:flex; flex-direction:column; gap:8px; min-height:0; }
.sect-lbl { font-size:12px; letter-spacing:.14em; text-transform:uppercase; font-weight:700; margin-bottom:2px; }
.meaning-sect { display:flex; flex-direction:column; }
.meaning-text { font-size:16px; color:var(--ctp-text); line-height:1.9; }
.mnem-sect { display:flex; gap:6px; align-items:flex-start; padding:5px 8px; background:rgba(203,166,247,.07); border-left:3px solid var(--ctp-mauve); border-radius:0 5px 5px 0; }
.note { background:none; border-left-color:var(--ctp-peach); }
.note .mnem-txt { overflow-wrap:anywhere; user-select:text; }
.sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
.mnem-ic { font-size:14px; flex-shrink:0; }
.mnem-txt { font-size:14px; color:var(--ctp-subtext1); line-height:1.6; }
.ex-sect { display:flex; flex-direction:column; gap:4px; }
.ex-line { display:flex; gap:5px; align-items:flex-start; }
.explain-lbl { margin-right:6px; padding:1px 5px; border:1px solid var(--ctp-surface1); border-radius:4px; font-size:11px; color:var(--ctp-subtext0); }
.ex-dash { color:var(--ctp-subtext0); font-size:13px; flex-shrink:0; padding-top:3px; }
.ex-text { font-size:16px; color:var(--ctp-subtext1); line-height:1.9; }
.easier-row { display:flex; gap:6px; padding:0 10px 4px; flex-shrink:0; }
.easier-btn { flex:1; padding:5px; background:none; border:1px dashed var(--ctp-surface2); border-radius:6px; font-size:13px; color:var(--ctp-subtext0); font-family:var(--font-ui); cursor:pointer; transition:color .15s,border-color .15s; }
.easier-btn:hover { color:var(--ctp-mauve); border-color:var(--ctp-mauve); }
.rev-btns { display:flex; gap:3px; padding:4px 7px 8px; flex-shrink:0; }
.rb { flex:1; display:flex; flex-direction:column; align-items:center; gap:1px; padding:6px 1px; border:1px solid transparent; border-radius:8px; cursor:pointer; font-family:var(--font-ui); font-size:14px; font-weight:700; transition:opacity .15s,transform .1s; }
.rb:active { transform:scale(.93); }
.ri { font-size:12px; opacity:.85; font-weight:400; }
.rb.again { background:rgba(243,139,168,.1); color:var(--ctp-red);     border-color:rgba(243,139,168,.2); }
.rb.hard  { background:rgba(249,226,175,.1); color:var(--ctp-yellow);  border-color:rgba(249,226,175,.2); }
.rb.good  { background:rgba(166,227,161,.1); color:var(--ctp-green);   border-color:rgba(166,227,161,.2); }
.rb.easy  { background:rgba(180,190,254,.1); color:var(--ctp-lavender);border-color:rgba(180,190,254,.2); }
.rb:hover { opacity:.75; }
.preserve-3d { transform-style:preserve-3d; }
.backface-hidden { backface-visibility:hidden; -webkit-backface-visibility:hidden; }
.rotate-y-180 { transform:rotateY(180deg); }
.meaning-text, .mnem-txt { white-space:pre-line; }
.ex-en { display:block; font-size:.9em; line-height:1.6; font-family:var(--font-ui); color:var(--ctp-subtext0); }
.card-wrap.selected .card-face { border-color:var(--ctp-mauve); }
.card-front:focus-visible { outline:2px solid var(--ctp-mauve); outline-offset:-3px; }
.ex-text { min-width:0; }
.front-sentence { font-size:clamp(17px, 2vw, 22px); line-height:1.7; color:var(--ctp-text); text-align:center; }
.blank { display:inline-block; width:2.4em; height:1em; margin:0 2px; border-bottom:2px solid var(--ctp-mauve); }
.front-gloss { font-size:clamp(16px, 2vw, 22px); line-height:1.5; color:var(--ctp-text); text-align:center; white-space:pre-line; }
.ask { font-size:14px; color:var(--ctp-subtext0); text-align:center; line-height:1.5; }
.answer { display:flex; gap:4px; width:100%; max-width:260px; margin-top:6px; }
.answer input { flex:1; min-width:0; padding:8px 10px; font-size:16px; text-align:center; background:var(--ctp-base); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); }
.answer button { padding:0 12px; background:var(--ctp-surface0); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); cursor:pointer; }
.show { background:none; border:none; cursor:pointer; padding:4px 10px; font-family:var(--font-ui); color:var(--ctp-subtext0); text-decoration:underline; }
.verdict { font-size:14px; color:var(--ctp-red); }
.verdict.ok { color:var(--ctp-green); }
.kanji-links { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px; }
.kanji-links a { padding:2px 7px; font-size:15px; background:var(--ctp-surface0); border-radius:6px; color:var(--ctp-lavender); text-decoration:none; }
.kanji-links a:hover { color:var(--ctp-blue); }
.cf-center { min-height:0; overflow-y:auto; }
@media (max-width: 768px) {
  .front-word { font-size:clamp(40px, 14vw, 64px); }
  .rb { padding:12px 1px; }
  .meaning-text, .ex-text { font-size:17px; }
  .kanji-links a { padding:8px 13px; font-size:18px; }
  .front-sentence, .front-gloss { font-size:22px; }
  .answer input { padding:12px; }
  .easier-btn, .flip-cue, .pos-tag, .lang-tag { font-size:12px; }
}
</style>
