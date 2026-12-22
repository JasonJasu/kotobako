<script lang="ts">
  // Plays a word after hovering over it for 3 seconds, or right away with the speaker button
  import type { Snippet } from 'svelte';
  import { onDestroy } from 'svelte';
  import { playWord } from '$lib/audio';

  let { word, lang, reading = '', button = false, children }:
    { word: string; lang: string; reading?: string; button?: boolean; children: Snippet } = $props();

  const DELAY = 3000;
  let progress = $state(0); // 0..1 while waiting
  let playing = $state(false);
  let failed = $state(false);
  let frame = 0;

  function start(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    const begin = performance.now();
    const tick = (now: number) => {
      progress = Math.min(1, (now - begin) / DELAY);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else play();
    };
    frame = requestAnimationFrame(tick);
  }
  function stop() { cancelAnimationFrame(frame); progress = 0; }
  export async function play() {
    stop();
    playing = true; failed = false;
    try { await playWord(word, lang, reading); } catch { failed = true; }
    playing = false;
  }
  onDestroy(() => cancelAnimationFrame(frame));

  function arc(p: number) {
    const a = Math.min(0.9999, p) * 2 * Math.PI - Math.PI / 2;
    return `M 12 2 A 10 10 0 ${p > 0.5 ? 1 : 0} 1 ${12 + 10 * Math.cos(a)} ${12 + 10 * Math.sin(a)}`;
  }
</script>

<span class="wrap" role="presentation" onpointerenter={start} onpointerleave={stop}>
  {@render children()}
  {#if progress > 0 || playing}
    <svg class="audio-circle" class:playing viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" class="arc-bg" />
      {#if playing}<circle cx="12" cy="12" r="4" class="arc-dot" />
      {:else}<path d={arc(progress)} class="arc-fill" fill="none" stroke-width="2" stroke-linecap="round" />{/if}
    </svg>
  {/if}
</span>
{#if button}
  <button class="speak" type="button" title={failed ? 'No audio available' : 'Play'} aria-label="Play {word}"
    onclick={(e) => { e.stopPropagation(); play(); }}>{failed ? '🔇' : '🔈'}</button>
{/if}

<style>
.audio-circle {
  position:absolute; top:-13px; right:-15px;
  width:22px; height:22px; pointer-events:none; z-index:5;
}
.audio-circle.sm {
  position:absolute; top:-8px; right:-10px;
  width:16px; height:16px;
}
.arc-bg   { fill:none; stroke:var(--ctp-surface1); stroke-width:2; }
.arc-fill { stroke:var(--ctp-mauve); }
.arc-dot  { fill:var(--ctp-mauve); }
.audio-circle.playing .arc-dot,
.audio-circle.sm.playing .arc-dot { animation:pulse-dot .6s ease infinite alternate; }
@keyframes pulse-dot { from { r:2; } to { r:4; } }
.wrap { position:relative; display:inline-flex; align-items:center; }
.speak { background:none; border:none; cursor:pointer; font-size:15px; line-height:1; padding:6px; opacity:.6; }
.speak:hover, .speak:focus-visible { opacity:1; }
</style>
