<script module lang="ts">
  // Kept outside the component, so a long download still shows its progress after visiting another page
  const work = $state({ id: '', progress: '', error: '' });
</script>

<script lang="ts">
  // The dictionary add-ons: install, update and remove
  import { getContext } from 'svelte';
  import { browser } from '$app/env';
  import { api } from '#lib/api.ts';
  import { sse } from '#lib/sse.ts';

  let { open = $bindable(false), onchange }: { open?: boolean; onchange?: () => void } = $props();
  const app: any = getContext('app');

  const SNOOZE = 'dictionaries-later';
  let later = $state(browser ? Number(localStorage.getItem(SNOOZE)) : 0);
  // Large ones are only offered once the others are done, so one click never starts a huge download
  const old = $derived.by(() => {
    const all = app.packs.filter((p: any) => p.old && !p.installing), small = all.filter((p: any) => !p.large);
    return small.length ? small : all;
  });
  // Add-ons are only useful together with their dictionary
  const shown = $derived(app.packs.filter((p: any) => p.installed || !p.extra || app.hasPack(p.language)));
  const day = (t: number) => new Date(t * 1000).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
  function notNow() {
    later = Date.now() + 30 * 86400_000;
    localStorage.setItem(SNOOZE, String(later));
  }
  async function setAuto(key: string, box: HTMLInputElement) {
    const on = box.checked;
    try { await app.saveSettings({ [key]: on }); work.error = ''; } catch (e: any) { box.checked = !on; work.error = e.message; }
  }
  async function updateOld() {
    open = true;
    for (const p of [...old]) {
      await install(p.id, true);
      if (work.error) break;
    }
  }

  async function install(id: string, ifNewer = false) {
    Object.assign(work, { id, error: '', progress: 'Starting…' });
    try {
      const res = await fetch('/api/dictionaries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ifNewer }) });
      for await (const d of sse(res)) {
        const mb = (n: number) => (n / 1e6).toFixed(0);
        if (d.status === 'error') work.error = d.error;
        else if (d.phase === 'download') work.progress = `Downloading ${mb(d.done)}${d.total ? ' / ' + mb(d.total) : ''} MB`;
        else if (d.phase === 'import') work.progress = `Adding words: ${d.done.toLocaleString()}`;
      }
    } catch (e: any) { work.error = e.message; }
    await finish();
  }
  async function remove(p: any) {
    if (!confirm(`Remove ${p.language} ${p.name}? Your cards are kept.`)) return;
    Object.assign(work, { id: p.id, error: '', progress: 'Removing…' });
    try { await api(`/api/dictionaries?id=${p.id}`, 'DELETE'); } catch (e: any) { work.error = e.message; }
    await finish();
  }
  async function finish() {
    work.id = '';
    await Promise.all([app.loadPacks(), app.loadDecks()]).catch(() => {}); // the first dictionary decides the first deck's language
    onchange?.();
  }
</script>

<div id="dictionaries">
  {#if old.length && Date.now() > later && !work.id}
    <div class="notice remind">
      <span>{old.map((p: any) => `${p.language} ${p.name}`).join(', ')}: not updated for over 3 months. The download is up to {old.reduce((n: number, p: any) => n + p.downloadMB, 0)} MB.</span>
      <span class="actions"><button class="btn primary" onclick={updateOld}>Update</button><button class="btn" onclick={notNow}>Not now</button></span>
    </div>
  {/if}
  <button class="btn" aria-expanded={open} onclick={() => open = !open}>{open ? '▾' : '▸'} Dictionaries ({app.packs.filter((p: any) => p.installed).length} installed)</button>
  {#if open}
    <section>
      <label class="auto"><input type="checkbox" checked={app.settings.auto_update} onchange={(e) => setAuto('auto_update', e.currentTarget)} />
        <span>Update dictionaries automatically<small>Checks once a month while Kotobako is open but not in use, and downloads only what has changed. Your cards don't change.</small></span></label>
      {#if app.settings.auto_update}
        {#each app.packs.filter((p: any) => p.installed && p.large) as p (p.id)}
          <label class="auto inner"><input type="checkbox" checked={app.settings.auto_update_large} onchange={(e) => setAuto('auto_update_large', e.currentTarget)} />
            <span>Include {p.language}<small>A {p.downloadMB} MB download, so it's checked every three months.</small></span></label>
        {/each}
      {/if}
      {#if shown.length < app.packs.length}<p class="more">Some dictionaries have add-ons, such as levels and stroke order. They appear here once the dictionary is installed.</p>{/if}
      {#each shown as p (p.id)}
        <div class="row">
          <div class="pack">
            <div><strong>{p.language}</strong> {p.name}</div>
            <div class="info" role={work.id === p.id ? 'status' : undefined}>{work.id === p.id ? work.progress : p.installing ? 'Installing…' : p.installed ? `✓ ${p.entries.toLocaleString()} entries · ${p.changes ? `up to date on ${day(p.current)}` : 'has no newer versions'}` : `${p.downloadMB} MB download`}</div>
            {#if p.error && work.id !== p.id}<div class="info bad">The automatic update didn't work: {p.error}. Kotobako will try again tomorrow.</div>{/if}
            <small>{p.credit}</small>
          </div>
          <div class="actions">
            {#if p.installed}
              <button class="btn" disabled={!!work.id || p.installing} title="Download the latest version" onclick={() => install(p.id)}>Update</button>
              <button class="btn danger" disabled={!!work.id || p.installing} onclick={() => remove(p)}>Remove</button>
            {:else}<button class="btn" disabled={!!work.id || p.installing} onclick={() => install(p.id)}>Install</button>{/if}
          </div>
        </div>
      {/each}
      {#if work.error}<p class="notice bad" role="alert">{work.error}</p>{/if}
    </section>
  {/if}
</div>

<style>
  #dictionaries { margin-top:28px; }
  section { margin-top:10px; }
  .row + .row { border-top:1px solid var(--ctp-surface0); }
  .pack { flex:1; min-width:200px; }
  strong { font-weight:600; color:var(--ctp-text); }
  .info { font-size:13px; }
  .info.bad { color:var(--ctp-red); }
  .remind { color:inherit; display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-bottom:12px; }
  .remind > span:first-child { flex:1; min-width:200px; }
  .auto { display:flex; gap:10px; align-items:flex-start; margin-bottom:12px; }
  .inner { margin-left:28px; }
  .auto small { display:block; }
  .more { margin-bottom:12px; }
</style>
