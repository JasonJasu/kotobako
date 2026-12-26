<script lang="ts">
  import { onMount } from 'svelte';
  import { deviceName } from '#lib/agent.ts';
  import { api } from '#lib/api.ts';

  let info: any = $state(null);
  let notice: { where: string; text: string; bad?: boolean } | null = $state(null);
  let busy = $state(false);
  let old = $state('');
  let password = $state('');
  let confirming = $state('');
  let all = $state(false);
  const when = (t: number) => new Date(t * 1000).toLocaleString('en', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  async function run(where: string, action: () => Promise<string>) {
    busy = true; notice = null;
    try { notice = { where, text: await action() }; } catch (e: any) { notice = { where, text: e.message, bad: true }; }
    busy = false;
  }
  const load = async () => { info = await api('/api/account'); return ''; };
  onMount(() => { run('page', load); });
  const logOut = () => run('page', async () => { await api('/api/account/logout', 'POST'); location.href = '/login'; return ''; });
  const end = (id?: string) => run('sessions', async () => { info = await api(`/api/account/sessions${id ? `?id=${id}` : ''}`, 'DELETE'); return 'Logged out'; });
  const change = () => run('password', async () => {
    await api('/api/account/password', 'POST', { old, password });
    old = password = '';
    await load();
    return 'Password changed. Your other devices are logged out.';
  });
  function remove() {
    if (!confirm("Delete your account with all your decks, cards and history? This can't be undone.")) return;
    run('delete', async () => { await api('/api/account', 'DELETE', { password: confirming }); location.href = '/login'; return ''; });
  }
</script>

{#snippet result(where: string)}{#if notice?.where === where && notice.text}<p class={['notice', { bad: notice.bad }]} role="status">{notice.text}</p>{/if}{/snippet}

<div class="panel-page">
  <h1>Account</h1>
  {@render result('page')}
  {#if info}
    <section>
      <div class="row"><span>Logged in as <strong>{info.email}</strong>{#if info.admin}{' '}<small>admin</small>{/if}</span><button class="btn" disabled={busy} onclick={logOut}>Log out</button></div>
    </section>

    <section>
      <h2>Where you're logged in</h2>
      {#each info.sessions as s (s.id)}
        <div class="row"><span>{deviceName(s.agent)}{#if s.here}{' '}<small class="ok">this device</small>{/if}<br><small>Last used {when(s.seen_at)}{s.address ? ` from ${s.address}` : ''}, logged in {when(s.created_at)}</small></span>
          {#if !s.here}<button class="btn" disabled={busy} onclick={() => end(s.id)}>Log out</button>{/if}</div>
      {/each}
      {#if info.sessions.length > 1}<div class="actions"><button class="btn danger" disabled={busy} onclick={() => end()}>Log out everywhere else</button></div>{/if}
      {@render result('sessions')}
    </section>

    <section>
      <h2>Login history</h2>
      <p>The last 90 days. If you don't recognise something, change your password.</p>
      <div class="wide"><table>
        <thead><tr><th>When</th><th>Device</th><th>Address</th><th>Result</th></tr></thead>
        <tbody>{#each all ? info.history : info.history.slice(0, 10) as h}
          <tr><td>{when(h.at)}</td><td>{deviceName(h.agent)}</td><td>{h.address || 'unknown'}</td><td class={h.ok ? 'ok' : 'bad'}>{h.ok ? 'Logged in' : 'Failed'}</td></tr>
        {/each}</tbody>
      </table></div>
      {#if info.history.length > 10}<div class="actions"><button class="btn" onclick={() => all = !all}>{all ? 'Show fewer' : `Show all ${info.history.length}`}</button></div>{/if}
    </section>

    <section>
      <h2>Change password</h2>
      <form class="actions" onsubmit={(e) => { e.preventDefault(); change(); }}>
        <input type="password" autocomplete="current-password" placeholder="Current password" aria-label="Current password" required bind:value={old} />
        <input type="password" autocomplete="new-password" placeholder="New, at least 10 characters" aria-label="New password" required minlength="10" maxlength="200" bind:value={password} />
        <button class="btn" disabled={busy}>Change password</button>
      </form>
      {@render result('password')}
    </section>

    <section>
      <h2>Delete account</h2>
      <p>Removes your decks, cards, history and their copies. To keep them, first press Download backup in <a href="/settings">Settings</a>: any Kotobako can open that file. Your email and login history can stay in the server's own backups for up to a week of copies.</p>
      <form class="actions" onsubmit={(e) => { e.preventDefault(); remove(); }}>
        <input type="password" autocomplete="current-password" placeholder="Your password" aria-label="Your password, to delete the account" required bind:value={confirming} />
        <button class="btn danger" disabled={busy}>Delete my account</button>
      </form>
      {@render result('delete')}
    </section>
  {/if}
</div>

<style>
  strong { font-weight:600; color:var(--ctp-text); }
  p a { color:var(--ctp-blue); }
  .ok { color:var(--ctp-green) !important; }
  .bad { color:var(--ctp-red); }
  form input { flex:1; min-width:200px; }
  .wide { overflow-x:auto; margin-top:8px; }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  th, td { padding:7px 10px 7px 0; text-align:left; white-space:nowrap; border-bottom:1px solid var(--ctp-surface0); }
  th { font-weight:500; color:var(--ctp-subtext0); }
</style>
