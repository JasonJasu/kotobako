<script lang="ts">
  import '../app.css';
  import { onMount, setContext } from 'svelte';
  import { browser } from '$app/env';
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { trackTime } from '#lib/activity.ts';
  import { api } from '#lib/api.ts';
  import { language } from '#lib/languages/index.ts';
  import { preview, SOURCE } from '#lib/preview.ts';
  import { applyTheme, usedTheme } from '#lib/theme.ts';
  let { children, data } = $props();
  // svelte-ignore state_referenced_locally (signing in or out loads the page again)
  const isPreview = data.preview;

  // svelte-ignore state_referenced_locally (signing in or out loads the page again)
  const { accounts, user, donate, signUpOpen } = data;
  // Only in the browser: the server draws pages for visitors and others at the same time
  if (browser) { preview.on = isPreview; preview.as = !accounts ? '' : user ? 'member' : isPreview ? 'visitor' : ''; }

  let deckId = $state('');
  let refresh = $state(0);
  let decks: any[] = $state([]);
  let stats: any = $state({ total: 0, due: 0, learned: 0, reviewedToday: 0, newWaiting: 0, studied: 0, goalDone: 0 });
  let deletedCard = $state('');
  let settingsLoaded = $state(false);
  let settings: any = $state({ new_per_day: 15, daily_goal: 0, show_reading: false, furigana: true, explanations: true, voice: '', mode: 'flip', one_card: false, record_activity: true, theme: '' });
  let packs: any[] = $state([]); // dictionary add-ons
  let lastLookup = $state(''); // so the menu goes back to the word you were reading
  const deck = $derived(decks.find((d) => d.id === deckId));

  // The deck in use is remembered on this device
  const remembered = () => { try { return localStorage.getItem('deck') ?? ''; } catch { return ''; } };
  $effect(() => { if (deckId) try { localStorage.setItem('deck', deckId); } catch { /* private browsing */ } });

  async function loadDecks() {
    decks = await api('/api/decks');
    if (!deckId) deckId = remembered();
    if (!decks.some((d) => d.id === deckId)) deckId = decks[0]?.id ?? '';
    await loadStats();
  }
  async function loadStats() {
    const id = deckId;
    if (!id) return;
    const fresh = await api(`/api/stats?deck_id=${id}`).catch(() => null);
    if (fresh && id === deckId) stats = fresh;
  }
  async function loadPacks() { packs = await api('/api/dictionaries'); }

  let backupLate = $state(false); // no copy reached the second backup folder for a week
  const checkBackup = () => api('/api/backup/folder').then((b) => { backupLate = b.late; }).catch(() => {});

  setContext('app', {
    preview: isPreview, // public: nothing can be saved
    accounts, // hosted for several people
    managesPacks: !isPreview && (!accounts || !!user?.admin), // may install dictionaries
    checkBackup,
    get deckId() { return deckId; },
    get refresh() { return refresh; },
    setDeck(id: string) { deckId = id; },
    bump() { refresh++; },
    get stats() { return stats; },
    get decks() { return decks; },
    get deck() { return deck; },
    loadDecks,
    loadStats,
    get packs() { return packs; },
    loadPacks,
    hasPack: (lang: string) => !packs.length || packs.some((p) => p.language === lang && p.installed && !p.extra),
    get isNew() { return packs.length > 0 && !packs.some((p) => p.installed); }, // no dictionary yet
    hasLevels: (lang: string) => !!language(lang).levels && packs.some((p) => p.language === lang && p.installed && p.levels),
    looked(search: string) { lastLookup = search; },
    get deletedCard() { return deletedCard; },
    cardDeleted(id: string) { deletedCard = id; loadStats(); },
    get settings() { return settings; },
    get settingsLoaded() { return settingsLoaded; },
    async saveSettings(changes: object) { settings = await api('/api/settings', 'PATCH', changes); }
  });

  const path = $derived(page.url.pathname);
  const counted = () => (path === '/' ? 'study' : path.startsWith('/writing') ? 'kanji' : ['dictionary', 'grammar'].find((p) => path.startsWith(`/${p}`)) ?? null);
  onMount(() => (isPreview ? undefined : trackTime(counted)));
  const signingIn = $derived(['/login', '/signup', '/reset'].includes(path));
  $effect(() => {
    if (signingIn) return;
    loadDecks().catch(() => {});
    loadPacks().catch(() => {});
    if (!isPreview && !accounts) checkBackup();
    api('/api/settings').then((s) => { settings = isPreview ? { ...s, theme: usedTheme() || s.theme } : s; }).catch(() => {}).finally(() => { settingsLoaded = true; });
  });
  $effect(() => { deckId; loadStats(); });
  $effect(() => {
    const { theme } = settings;
    if (!theme) return; // not loaded yet
    light = applyTheme(theme);
    const device = matchMedia('(prefers-color-scheme: light)');
    const follow = () => { light = applyTheme(theme); };
    device.addEventListener('change', follow);
    return () => device.removeEventListener('change', follow);
  });

  // The button in the menu. People with settings of their own find the same choice there, with a third: as the device.
  let light = $state(false);
  onMount(() => { light = document.documentElement.dataset.theme === 'light'; });
  function switchTheme() {
    settings = { ...settings, theme: light ? 'dark' : 'light' }; // at once, also when it can't be saved
    api('/api/settings', 'PATCH', { theme: settings.theme }).catch(() => {});
  }

  // Phones show the first four; the rest are under More
  const LINKS = $derived([['/', 'Study'], ['/dictionary', 'Dictionary'], ['/decks', 'Decks'], ['/writing', language(deck?.language).writing?.menu ?? 'Writing'], ['/grammar', 'Grammar'], ['/match', 'Match'], ['/progress', 'Progress'], ['/settings', 'Settings'], ['/account', 'Account'], ['/admin', 'People'], ['/about', 'About']]
    .filter(([href]) => (isPreview ? !['/decks', '/progress', '/settings', '/account', '/admin'].includes(href) : href === '/account' || href === '/about' ? accounts : href === '/admin' ? user?.admin : true)));
  const current = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const title = $derived((path === '/dictionary' && page.url.searchParams.get('q')) || (current('/about') ? 'About' : LINKS.find(([href]) => href !== '/' && current(href))?.[1]));
  const ABOUT = `Look words up in ten languages and try flashcards with spaced repetition. ${accounts ? 'Kotobako is a free dictionary and flashcard app.' : 'A preview of Kotobako, a free dictionary and flashcard app for your own computer.'}`;
  let more = $state(false);
  let moreEl: HTMLElement | undefined = $state();
  afterNavigate(() => { more = false; loadStats(); });
</script>

<svelte:window onclick={(e) => { if (more && !moreEl?.contains(e.target as Node)) more = false; }}
  onkeydown={(e) => { if (e.key === 'Escape') more = false; }} />

<svelte:head>
  <title>{title ? `${title} · Kotobako` : 'Kotobako'}</title>
  {#if isPreview || accounts}
    <meta name="description" content={ABOUT} />
    <!-- What chat apps and social sites show under a link. They need the full address of the picture. -->
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Kotobako" />
    <meta property="og:title" content={title ? `${title} · Kotobako` : 'Kotobako 言箱'} />
    <meta property="og:description" content={ABOUT} />
    <meta property="og:url" content={page.url.href} />
    <meta property="og:image" content="{page.url.origin}/link-preview.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Kotobako, with a card for the Japanese word 覚える, to remember" />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
</svelte:head>

{#snippet icon(name: string)}
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {#if name === '/'}<path d="M3 7h13v13H3zM7 7V4h14v13h-5" />
    {:else if name === '/dictionary'}<path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM4 17h16" />
    {:else if name === '/decks'}<path d="M4 6h16M4 12h16M4 18h10" />
    {:else if name === '/writing'}<path d="M4 4h16v16H4zM12 4v16M4 12h16" />
    {:else if name === '/grammar'}<path d="M5 4h14v12H9l-4 4z" />
    {:else if name === '/match'}<path d="M3 5h7v6H3zM14 13h7v6h-7zM10 8h4a3 3 0 0 1 3 3v2" />
    {:else if name === '/progress'}<path d="M5 20v-9M12 20V4M19 20v-6" />
    {:else if name === '/settings'}<path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" />
    {:else if name === '/account'}<circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
    {:else if name === '/admin'}<circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />
    {:else if name === 'donate'}<path d="M12 20S4 15 4 9.5A4 4 0 0 1 12 8a4 4 0 0 1 8 1.5C20 15 12 20 12 20z" />
    {:else if name === 'light'}<circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    {:else if name === 'dark'}<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
    {:else if name === '/about'}<circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
    {:else}<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3" />{/if}
  </svg>
{/snippet}
{#snippet link(href: string, label: string)}
  <a href={href === '/dictionary' ? href + lastLookup : href} aria-current={current(href) ? 'page' : undefined}>
    {@render icon(href)}{label}{#if href === '/' && stats.due > 0}<span class="count" title="{stats.due} cards due">{stats.due}</span>{/if}{#if href === '/settings' && backupLate}<span class="count" title="Your second backup folder needs a look">!</span>{/if}
  </a>
{/snippet}

{#if signingIn}
  {@render children()}
{:else}
  <div class="shell">
    <nav aria-label="Main">
      <div class="brand"><span class="jp">言箱</span>kotobako</div>
      {#each LINKS.slice(0, 4) as [href, label]}{@render link(href, label)}{/each}
      <div class="rest" bind:this={moreEl}>
        <button class={['more', { on: LINKS.slice(4).some(([href]) => current(href)) }]} aria-expanded={more} onclick={() => more = !more}>{@render icon('more')}More</button>
        <div class={['menu', { open: more }]}>{#each LINKS.slice(4) as [href, label]}{@render link(href, label)}{/each}{#if donate}<a href={donate} target="_blank" rel="noopener">{@render icon('donate')}Donate</a>{/if}
          <button class="mode" disabled={!settingsLoaded} onclick={switchTheme}>{@render icon(light ? 'dark' : 'light')}{light ? 'Dark mode' : 'Light mode'}</button></div>
      </div>
    </nav>
    <main style:--font-jp={language(deck?.language).font}>
      {#if isPreview && accounts}
        <div class="preview"><span>Have a look around: your answers aren't saved. {signUpOpen ? 'Make an account' : 'Log in'} for decks of your own.</span>
          <span class="join">{#if signUpOpen}<a class="btn primary" href="/signup">Sign up</a>{/if}<a class={['btn', { primary: !signUpOpen }]} href="/login">Log in</a></span></div>
      {:else if isPreview}<p class="preview">This is a preview, so nothing is saved. <a href={SOURCE}>Get Kotobako</a> to make your own decks.</p>{/if}
      {@render children()}
    </main>
  </div>
{/if}

<style>
.shell { display:flex; height:100dvh; overflow:hidden; }
main { flex:1; min-width:0; min-height:0; overflow:hidden; display:flex; flex-direction:column; }
.preview { flex-shrink:0; padding:7px 14px; font-size:14px; text-align:center; background:var(--ctp-surface0); color:var(--ctp-text); }
.preview a:not(.btn) { color:var(--ctp-blue); }
div.preview { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:6px 14px; }
.join { display:flex; gap:8px; }
nav { width:200px; flex-shrink:0; display:flex; flex-direction:column; gap:4px; padding:18px 12px; background:var(--ctp-mantle); border-right:1px solid var(--ctp-surface0); overflow-y:auto; }
.brand { display:flex; align-items:baseline; gap:9px; padding:0 10px 14px; font-size:15px; font-weight:600; color:var(--ctp-text); }
.brand .jp { font-size:24px; font-weight:400; color:var(--ctp-mauve); }
nav a, .more, .mode { display:flex; align-items:center; gap:11px; padding:10px; border-radius:8px; color:var(--ctp-subtext1); font:15px var(--font-ui); text-decoration:none; }
nav a:hover, .mode:hover { background:var(--ctp-surface0); }
nav a[aria-current=page] { background:var(--ctp-mauve); color:var(--ctp-crust); font-weight:600; }
svg { width:20px; height:20px; flex-shrink:0; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.count { margin-left:auto; font-size:13px; }
.rest, .menu { display:flex; flex-direction:column; gap:4px; flex:1; }
.menu a:last-of-type { margin-top:auto; }
.more, .mode { background:none; border:none; cursor:pointer; }
.more { display:none; }
@media (max-width: 768px) {
  .shell { flex-direction:column-reverse; }
  nav { width:100%; flex-direction:row; gap:2px; padding:5px 6px calc(5px + env(safe-area-inset-bottom)); border-right:none; border-top:1px solid var(--ctp-surface0); overflow:visible; position:relative; z-index:50; }
  .brand { display:none; }
  nav > a, .more { flex:1; min-width:0; flex-direction:column; justify-content:center; gap:3px; padding:7px 2px; font-size:12px; position:relative; }
  .more.on { background:var(--ctp-mauve); color:var(--ctp-crust); font-weight:600; }
  .count { position:absolute; top:2px; left:calc(50% + 6px); margin:0; padding:0 6px; border-radius:9px; background:var(--ctp-red); color:var(--ctp-crust); font-size:11px; line-height:16px; }
  .rest { flex-direction:row; }
  .more { display:flex; }
  .menu { display:none; position:absolute; right:8px; bottom:calc(100% + 8px); width:190px; padding:6px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); border-radius:12px; box-shadow:0 8px 30px rgba(0,0,0,.35); }
  .menu.open { display:flex; }
  .menu a, .mode { padding:13px 12px; font-size:16px; }
}
</style>
