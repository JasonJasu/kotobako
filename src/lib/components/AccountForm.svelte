<script lang="ts">
  // Logging in, making an account, and choosing a new password: the pages people see before they are signed in
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { api } from '#lib/api.ts';
  import { usedTheme } from '#lib/theme.ts';

  let { kind }: { kind: 'login' | 'signup' | 'reset' } = $props();
  let email = $state('');
  let password = $state('');
  let token = $state(''); // from the part of the link after #, which browsers never send along
  let ready = $state(false);
  let error = $state('');
  let busy = $state(false);
  let open = $state(false); // anyone may sign up
  let full = $state(''); // why nobody can at the moment
  const TITLES = { login: 'Log in', signup: 'Make your account', reset: 'Choose a new password' };
  const blocked = $derived(ready && !token && (kind === 'reset' || (kind === 'signup' && (!open || !!full))));

  onMount(async () => {
    token = location.hash.slice(1);
    if (token) history.replaceState(history.state, '', location.pathname); // so it doesn't stay in the address bar
    if (kind !== 'reset') {
      const state = await api('/api/account/signup').catch(() => null);
      open = state?.open ?? false; full = state?.full ?? '';
    }
    ready = true;
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true; error = '';
    try {
      await api(`/api/account/${kind}`, 'POST', kind === 'reset' ? { token, password } : { email, password, ...(kind === 'signup' && { invite: token }) });
      if (kind === 'signup' && usedTheme()) await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Kotobako-As': 'member' }, body: JSON.stringify({ theme: usedTheme() }) }).catch(() => {}); // chosen while looking around
      location.href = '/';
    } catch (err: any) { error = err.message; busy = false; }
  }
</script>

<svelte:head><title>{TITLES[kind]} · Kotobako</title></svelte:head>

<main>
  <div class="mark jp">言箱</div>
  {#if blocked}
    <p>{kind === 'signup' && full ? full : kind === 'signup' ? 'You need an invitation to make an account here. Open the link you were given.' : 'Open the link you were given to choose a new password.'}</p>
    <p><a href="/login">Log in</a></p>
  {:else}
    <form onsubmit={submit}>
      <h1>{TITLES[kind]}</h1>
      {#if kind !== 'reset'}
        <label for="email">Email</label>
        <input id="email" type="email" autocomplete="username" required maxlength="254" bind:value={email} />
      {/if}
      <label for="pw">{kind === 'reset' ? 'New password' : 'Password'}</label>
      <input id="pw" type="password" autocomplete={kind === 'login' ? 'current-password' : 'new-password'} required minlength={kind === 'login' ? undefined : 10} maxlength="200" aria-describedby={kind === 'login' ? undefined : 'rule'} bind:value={password} />
      {#if kind !== 'login'}<small id="rule">At least 10 characters</small>{/if}
      <button class="btn primary" disabled={busy || !ready}>{busy ? 'One moment…' : TITLES[kind]}</button>
      {#if error}<p role="alert">{error}</p>{/if}
    </form>
    {#if kind === 'login'}
      <p>{#if open}New here? <a href="/signup">Make an account</a>.{' '}{/if}Forgot your password? Ask whoever runs this Kotobako for a link to choose a new one.</p>
    {:else if kind === 'signup'}
      <p>Kotobako keeps your email address, and for 90 days when and from where you logged in. Only you see your decks in the app. You can delete everything at any time.</p>
      <p>Already have an account? <a href="/login">Log in</a></p>
    {/if}
  {/if}
  {#if page.data.visitors}<p><a href="/" data-sveltekit-reload>Look around without an account</a></p>{/if}
  {#if page.data.donate}<p><a href={page.data.donate} rel="noopener">Support Kotobako with a donation</a></p>{/if}
</main>

<style>
  main { min-height:100dvh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20px; padding:24px; }
  .mark { font-size:64px; color:var(--ctp-mauve); }
  h1 { font-size:20px; font-weight:600; margin-bottom:4px; }
  form { display:flex; flex-direction:column; gap:10px; width:min(340px, 100%); }
  label { font-size:14px; color:var(--ctp-subtext1); }
  small { font-size:13px; color:var(--ctp-subtext0); }
  input { padding:12px; font-size:16px; background:var(--ctp-mantle); border:1px solid var(--ctp-surface2); border-radius:8px; color:var(--ctp-text); }
  .btn { margin-top:6px; padding:12px; font-size:15px; }
  p { width:min(340px, 100%); font-size:14px; line-height:1.6; color:var(--ctp-subtext1); }
  p[role=alert] { color:var(--ctp-red); }
  a { color:var(--ctp-blue); }
</style>
