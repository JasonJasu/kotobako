<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { api } from '#lib/api.ts';

  let users: any[] = $state([]);
  let invites: any[] = $state([]);
  let note = $state('');
  let link: { text: string; url: string } | null = $state(null);
  let error = $state('');
  let busy = $state(false);
  let copied = $state(false);
  const day = (t: number | null) => (t ? new Date(t * 1000).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');

  async function run(action: () => Promise<unknown>) {
    busy = true; error = '';
    try { await action(); } catch (e: any) { error = e.message; }
    busy = false;
  }
  onMount(() => { run(async () => { [users, invites] = await Promise.all([api('/api/admin/users'), api('/api/admin/invites')]); }); });
  function show(text: string, path: string) { link = { text, url: location.origin + path }; copied = false; }
  const makeInvite = () => run(async () => {
    const made = await api('/api/admin/invites', 'POST', { note });
    invites = made.invites; note = '';
    show('Send this link to one person. It works once, within 14 days, and is only shown now.', made.path);
  });
  const reset = (u: any) => run(async () => show(`Send this link to ${u.email}. It works once, within a day, and is only shown now.`, (await api('/api/admin/reset', 'POST', { id: u.id })).path));
  const change = (u: any, changes: object, question: string) => { if (confirm(question)) run(async () => { users = await api('/api/admin/users', 'PATCH', { id: u.id, ...changes }); }); };
  const remove = (u: any) => { if (confirm(`Delete ${u.email} with all their cards and copies? This can't be undone.`)) run(async () => { users = await api(`/api/admin/users?id=${u.id}`, 'DELETE'); }); };
  const copy = () => navigator.clipboard.writeText(link!.url).then(() => { copied = true; }).catch(() => { error = 'Copying is not allowed here. Select the link instead.'; });
</script>

<div class="panel-page">
  <h1>People</h1>
  {#if error}<p class="notice bad" role="alert">{error}</p>{/if}
  {#if link}
    <section role="status">
      <p>{link.text}</p>
      <div class="actions"><input readonly value={link.url} aria-label="Link" onfocus={(e) => e.currentTarget.select()} /><button class="btn primary" onclick={copy}>{copied ? '✓ Copied' : 'Copy'}</button></div>
    </section>
  {/if}

  <section>
    <h2>Invite someone</h2>
    <form class="actions" onsubmit={(e) => { e.preventDefault(); makeInvite(); }}>
      <input bind:value={note} maxlength="100" placeholder="Who is it for? (only you see this)" aria-label="Who the invitation is for" />
      <button class="btn" disabled={busy}>Make an invitation</button>
    </form>
    {#each invites as i (i.id)}
      <div class="row"><span>{i.note || 'Invitation'} <small>not used yet, works until {day(i.expires)}</small></span>
        <button class="btn danger" disabled={busy} onclick={() => run(async () => { invites = await api(`/api/admin/invites?id=${i.id}`, 'DELETE'); })}>Withdraw</button></div>
    {/each}
  </section>

  <section>
    <h2>Accounts ({users.length})</h2>
    <p>You see who has an account, not what is in it.</p>
    {#each users as u (u.id)}
      {const own = $derived(u.email === page.data.user?.email)}
      <div class="row"><span class="who">{u.email}{#if u.admin}{' '}<small>admin</small>{/if}{#if u.disabled}{' '}<small class="off">turned off</small>{/if}<br><small>Since {day(u.created_at)}, last here {day(u.seen_at)}, {(u.size / 2 ** 20).toFixed(1)} MB</small></span>
        {#if own}<small>you</small>{:else}<div class="actions">
          <button class="btn" disabled={busy || u.disabled} onclick={() => reset(u)}>New password link</button>
          <button class="btn" disabled={busy || u.disabled} onclick={() => change(u, { admin: !u.admin }, u.admin ? `Take admin rights from ${u.email}?` : `Make ${u.email} an admin? They can then invite people, turn off accounts and change dictionaries.`)}>{u.admin ? 'Not admin' : 'Make admin'}</button>
          <button class="btn danger" disabled={busy} onclick={() => change(u, { disabled: !u.disabled }, u.disabled ? `Let ${u.email} log in again?` : `Turn off ${u.email}? They are logged out and can't come back until you turn it on. Their cards are kept.`)}>{u.disabled ? 'Turn on' : 'Turn off'}</button>
          {#if u.disabled}<button class="btn danger" disabled={busy} onclick={() => remove(u)}>Delete</button>{/if}
        </div>{/if}</div>
    {/each}
  </section>
  <p><a class="btn" href="/dictionary#dictionaries">Install dictionaries for everyone</a></p>
</div>

<style>
  form input, section input[readonly] { flex:1; min-width:200px; }
  .row .actions { margin-top:0; }
  .who { overflow-wrap:anywhere; }
  .off { color:var(--ctp-red); }
</style>
