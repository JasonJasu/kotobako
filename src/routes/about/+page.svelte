<script lang="ts">
  import { getContext, onMount } from 'svelte';
  import { api } from '#lib/api.ts';
  import { SOURCE } from '#lib/preview.ts';

  let { data } = $props();
  const app: any = getContext('app');
  const installed = $derived(app.packs.filter((p: any) => p.installed));
  const languages = $derived([...new Set<string>(installed.map((p: any) => p.language))]);
  let voices: string[] = $state([]);
  onMount(async () => { voices = await api('/api/voices').then((list) => [...new Set<string>(list.map((v: any) => v.credit))]).catch(() => []); });
</script>

<div class="panel-page">
  <h1>About Kotobako</h1>
  <p>Kotobako is a dictionary and flashcard app. Look up a word, save it to a deck, and Kotobako brings it back until you remember it.</p>
  {#if app.preview && app.accounts}
    <section>
      <h2>Without an account</h2>
      <p>You can use the dictionaries, the grammar and the writing pages, and study a small sample deck of each language. Your answers stay in this browser tab and are gone once you close it.</p>
      <p>With an account you make your own decks, import words and Anki files, and see your progress{data.signUpOpen ? '' : '. Accounts here are by invitation'}.</p>
      <div class="actions">{#if data.signUpOpen}<a class="btn primary" href="/signup">Sign up</a>{/if}<a class="btn" href="/login">Log in</a><a class="btn" href={SOURCE}>Run it on your own computer</a></div>
    </section>
  {:else if app.preview}
    <section>
      <h2>This is a preview</h2>
      <p>The dictionaries, grammar and writing pages work as in the app. Each language has a small sample deck to study: your answers stay in this browser tab and are gone once you close it.</p>
      <p>The app itself runs on your own computer, free and without an account. There you also make your own decks, import words and Anki files, see your progress, and look words up without internet.</p>
      <div class="actions"><a class="btn primary" href={SOURCE}>Get Kotobako on GitHub</a></div>
    </section>
  {:else}
    <div class="actions"><a class="btn" href={SOURCE}>Kotobako on GitHub</a></div>
  {/if}

  {#if data.donate}
    <section>
      <h2>Support Kotobako</h2>
      <p>Kotobako is not for profit: it is free, without ads, and nothing in it has to be paid for. Donations help with the costs of running it.</p>
      <div class="actions"><a class="btn primary" href={data.donate} target="_blank" rel="noopener">Donate</a></div>
    </section>
  {/if}
  {#if data.accounts}
    <section>
      <h2>What is kept about {app.preview ? 'people with an account' : 'you'}</h2>
      <p>Your email address, a scrambled form of your password, and for 90 days when, from which address and with which browser you logged in. Your decks, answers, searches and settings are in a file of their own, which other people here can't open. Whoever runs this server could.</p>
      {#if app.preview}<p>With an account you can download all your decks and history, and delete everything, at any time.</p>
      {:else}<p>You can download all your decks and history in <a href="/settings">Settings</a>, and delete everything under <a href="/account">Account</a>.</p>{/if}
    </section>
  {/if}

  <section>
    <h2>Dictionaries and data</h2>
    <p>Kotobako stands on other people's work, under their own licences. The <a href="{SOURCE}#credits">full list of credits</a> has links to all of them.</p>
    {#each languages as language (language)}
      <h3>{language}</h3>
      <ul>{#each installed.filter((p: any) => p.language === language) as p (p.id)}<li>{p.name}: {p.credit}</li>{/each}</ul>
    {/each}
  </section>
  <section>
    <h2>Voices</h2>
    {#if voices.length}
      <p>Japanese: {voices.join(', ')}, made with {#if voices.some((v) => v.startsWith('VOICEVOX'))}<a href="https://voicevox.hiroshiba.jp">VOICEVOX</a>{:else}<a href="https://coeiroink.com">COEIROINK</a>{/if}.</p>
    {/if}
    <p>{voices.length ? 'Other languages use' : 'Words are spoken with'} the voices of your own device.{#if data.onlineVoice}{' '}If it has none for a language, the audio comes from Google Translate{app.preview || app.accounts ? ' through this server, so Google gets the word but not your address' : ''}.{/if}</p>
  </section>
  <section>
    <h2>Typefaces</h2>
    <p>Your browser loads the typefaces from Google Fonts, so Google sees your internet address and which browser you use.</p>
  </section>
  <section>
    <h2>Questions and problems</h2>
    <p>Write to the maker of Kotobako by <a href="{SOURCE}/issues">opening an issue on GitHub</a>. Everyone can read it, so leave out your email address and anything else private.</p>
  </section>
</div>

<style>
  p { max-width:65ch; }
  p + p, .actions { margin-top:10px; }
  section { margin-top:14px; }
  p a { color:var(--ctp-blue); }
  h3 { margin:14px 0 4px; font-size:15px; font-weight:600; color:var(--ctp-text); }
  ul { padding-left:18px; list-style:disc; }
  li { margin:2px 0; }
</style>
