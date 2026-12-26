<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '#lib/api.ts';
  import AccountForm from '#lib/components/AccountForm.svelte';
  import { applyTheme } from '#lib/theme.ts';

  let { data } = $props();

  let ready = $state(true);
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  onMount(async () => {
    if (data.accounts) return;
    const info = await api('/api/login').catch(() => ({ ready: true }));
    ready = info.ready;
    if (info.theme) applyTheme(info.theme); // a new device doesn't know it yet
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true; error = '';
    try { await api('/api/login', 'POST', { password }); location.href = '/'; }
    catch (err: any) { error = err.message; busy = false; }
  }
</script>

{#if data.accounts}<AccountForm kind="login" />{:else}
<main>
  <div class="mark jp">言箱</div>
  {#if ready}
    <form onsubmit={submit}>
      <label for="pw">Kotobako password</label>
      <input id="pw" type="password" autocomplete="current-password" bind:value={password} />
      <button class="btn primary" disabled={!password || busy}>Open Kotobako</button>
      {#if error}<p role="alert">{error}</p>{/if}
    </form>
  {:else}
    <p>To use Kotobako here, first open it on the computer it runs on and choose a password in <strong>Settings → Phone</strong>.</p>
  {/if}
</main>
{/if}

<style>
  main { min-height:100dvh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:24px; padding:24px; }
  .mark { font-size:64px; color:var(--ctp-mauve); }
  form { display:flex; flex-direction:column; gap:12px; width:min(320px, 100%); }
  label { font-size:14px; color:var(--ctp-subtext1); }
  input { padding:12px; font-size:16px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); }
  .btn { padding:12px; font-size:15px; }
  p { max-width:340px; font-size:14px; line-height:1.6; color:var(--ctp-subtext1); }
  p[role=alert] { color:var(--ctp-red); }
</style>
