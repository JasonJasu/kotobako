<script module lang="ts">
  // Kept outside the component, so a long download still shows its progress after visiting another page
  const work = $state({ id: '', progress: '', error: '' });
</script>

<script lang="ts">
  // The dictionary add-ons: install, update and remove
  import { getContext } from 'svelte';
  import { api } from '$lib/api';
  import { sse } from '$lib/sse';

  let { open = $bindable(false), onchange }: { open?: boolean; onchange?: () => void } = $props();
  const app: any = getContext('app');

  async function install(id: string) {
    Object.assign(work, { id, error: '', progress: 'Starting…' });
    try {
      const res = await fetch('/api/dictionaries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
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
    if (!confirm(`Remove the ${p.language} dictionary? Your cards are kept.`)) return;
    Object.assign(work, { id: p.id, error: '', progress: 'Removing…' });
    try { await api(`/api/dictionaries?id=${p.id}`, 'DELETE'); } catch (e: any) { work.error = e.message; }
    await finish();
  }
  async function finish() {
    work.id = '';
    await app.loadPacks().catch(() => {});
    onchange?.();
  }
</script>

<div id="dictionaries">
  <button class="btn" aria-expanded={open} onclick={() => open = !open}>{open ? '▾' : '▸'} Dictionaries ({app.packs.filter((p: any) => p.installed).length} installed)</button>
  {#if open}
    <section>
      {#each app.packs as p (p.id)}
        <div class="row">
          <div class="pack">
            <div><strong>{p.language}</strong> {p.name}</div>
            <div class="info" role={work.id === p.id ? 'status' : undefined}>{work.id === p.id ? work.progress : p.installing ? 'Installing…' : p.installed ? `✓ ${p.entries.toLocaleString()} entries` : `${p.downloadMB} MB download`}</div>
            <small>{p.credit}</small>
          </div>
          <div class="actions">
            {#if p.installed}
              <button class="btn" disabled={!!work.id} title="Download the latest version" onclick={() => install(p.id)}>Update</button>
              <button class="btn danger" disabled={!!work.id} onclick={() => remove(p)}>Remove</button>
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
</style>
