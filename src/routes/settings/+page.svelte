<script lang="ts">
  import { getContext, onMount } from 'svelte';
  import { api } from '#lib/api.ts';
  import { play } from '#lib/audio.ts';
  import SpeakerIcon from '#lib/components/SpeakerIcon.svelte';
  import { FIELDS, parseAnki, toCards, type Field, type ParsedAnki } from '#lib/anki.ts';

  const app: any = getContext('app');
  let notice: { where: string; text: string; bad?: boolean } | null = $state(null);
  let busy = $state(false);

  // Runs an action and shows its result (or error) next to the button
  async function run(where: string, action: () => Promise<string>) {
    busy = true; notice = null;
    try { notice = { where, text: await action() }; }
    catch (e: any) { notice = { where, text: e.message, bad: true }; }
    busy = false;
  }

  const save = (changes: object) => run('study', async () => { await app.saveSettings(changes); app.loadStats(); return 'Saved'; });

  // Voice
  let voices: { id: string; name: string; credit: string }[] = $state([]);
  onMount(async () => { voices = await api('/api/voices').catch(() => []); });
  const tryVoice = () => run('voice', async () => { await play('日本語', 'Japanese', 'にほんご'); return ''; });

  // Activity
  let activity: any = $state(null);
  const loadActivity = async () => { activity = await api('/api/activity').catch(() => null); };
  onMount(loadActivity);
  const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const length = (seconds: number) => {
    const minutes = Math.round(seconds / 60);
    return minutes < 1 ? 'less than a minute' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  };
  const deleteActivity = () => {
    if (!confirm("Delete the activity record? This can't be undone. Your cards, answers and search history are kept.")) return;
    run('activity', async () => { await api('/api/activity', 'DELETE'); await loadActivity(); return 'Deleted'; });
  };

  // Backup
  function restore(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    run('backup', async () => {
      let data;
      try { data = JSON.parse(await file.text()); } catch { throw new Error("This isn't a Kotobako backup file"); }
      const when = data.created ? new Date(data.created).toLocaleString() : 'an unknown date';
      if (!confirm(`Replace everything in Kotobako with the backup from ${when}? A copy of your current data is saved first.`)) return 'Nothing changed';
      const r = await api('/api/backup', 'POST', data);
      setTimeout(() => location.reload(), 1500);
      return `Restored ${r.decks} decks and ${r.cards} cards. Reloading…`;
    });
  }

  let copies: { name: string; made: number; reason: string }[] = $state([]);
  onMount(async () => { copies = await api('/api/backup/auto').catch(() => []); });
  const REASONS: Record<string, string> = { daily: 'daily', 'before-update': 'before an upgrade', 'before-restore': 'before a restore' };
  function restoreCopy(c: { name: string; made: number }) {
    if (!confirm(`Go back to the copy from ${new Date(c.made).toLocaleString()}? Everything in Kotobako is replaced. A copy of your current data is saved first.`)) return;
    run('copies', async () => {
      const r = await api('/api/backup/auto', 'POST', { name: c.name });
      setTimeout(() => location.reload(), 1500);
      return `Restored ${r.decks} decks and ${r.cards} cards. Reloading…`;
    });
  }

  // Second backup folder
  let second: any = $state(null);
  let newFolder = $state('');
  onMount(async () => { second = await api('/api/backup/folder').catch(() => null); });
  const chooseFolder = (folder: string | null) => run('folder', async () => {
    if (folder === null && !confirm('Stop saving copies to this folder? The copies already there are kept.')) return '';
    second = await api('/api/backup/folder', 'POST', { folder });
    newFolder = '';
    app.checkBackup();
    return folder ? 'A copy is saved there now' : 'Stopped. The copies already there were kept.';
  });
  const saveSecond = () => run('folder', async () => {
    second = await api('/api/backup/folder', 'PUT');
    app.checkBackup();
    if (second.error) throw new Error(second.error);
    return 'Your copy is up to date';
  });

  // Anki
  const LABELS: Record<string, string> = { word: 'Word', reading: 'Reading', meaning: 'Meaning', translation: 'Translation', example: 'Example', notes: 'My notes' };
  let anki: ParsedAnki | null = $state(null);
  let fields: (Field | '')[] = $state([]);
  async function openAnki(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; anki = null; notice = null;
    if (!file) return;
    if (/\.(apkg|colpkg)$/i.test(file.name)) {
      notice = { where: 'anki', bad: true, text: 'In Anki, choose File → Export → "Notes in Plain Text (.txt)" and open that file instead.' };
      return;
    }
    const parsed = parseAnki(await file.text());
    if (!parsed.rows.length) { notice = { where: 'anki', bad: true, text: 'No cards found in this file' }; return; }
    fields = parsed.guess; anki = parsed;
  }
  const importAnki = () => run('anki', async () => {
    const r = await api('/api/anki', 'POST', { deck_id: app.deckId, cards: toCards(anki!, fields) });
    anki = null;
    app.bump(); app.loadStats();
    return `Added ${r.added} card${r.added === 1 ? "" : "s"}${r.skipped ? `, skipped ${r.skipped} already in the deck` : ''}`;
  });

  // Phone
  let phone: any = $state(null);
  let newPassword = $state('');
  const loadPhone = async () => { phone = await api('/api/password').catch(() => null); };
  onMount(loadPhone);
  const setPassword = (password: string | null) => run('phone', async () => {
    await api('/api/password', 'POST', { password });
    newPassword = '';
    await loadPhone();
    return password ? 'Password saved. Other devices need to sign in with it.' : 'Password removed. Only this computer can open Kotobako now.';
  });

  // Trash
  let trash: any[] = $state([]);
  let cardTrash: any[] = $state([]);
  const loadTrash = async () => {
    [trash, cardTrash] = await Promise.all([api('/api/decks/trash').catch(() => []), api('/api/cards/trash').catch(() => [])]);
  };
  const restoreCard = (c: any) => run('cards', async () => {
    await api('/api/cards/trash', 'POST', { id: c.id });
    await loadTrash(); app.bump(); app.loadStats();
    return `Restored ${c.word} to ${c.deck}`;
  });
  function purgeCards(c?: any) {
    if (!confirm(`Permanently delete ${c ? c.word : `all ${cardTrash.length} cards in the trash`}? This can't be undone.`)) return;
    run('cards', async () => { await api(`/api/cards/trash${c ? `?id=${c.id}` : ''}`, 'DELETE'); await loadTrash(); return 'Deleted'; });
  }
  onMount(loadTrash);
  $effect(() => { app.decks; app.deletedCard; app.refresh; loadTrash(); });
  const restoreDeck = (d: any) => run('trash', async () => {
    await api('/api/decks/trash', 'POST', { id: d.id });
    await app.loadDecks();
    return `Restored ${d.name}`;
  });
  function purge(d: any) {
    if (!confirm(`Permanently delete "${d.name}" and its ${d.cards} cards? This can't be undone.`)) return;
    run('trash', async () => { await api(`/api/decks/trash?id=${d.id}`, 'DELETE'); await loadTrash(); return `Deleted ${d.name}`; });
  }
</script>

{#snippet result(where: string)}
  {#if notice?.where === where && notice.text}<p class={['notice', { bad: notice.bad }]} role="status">{notice.text}</p>{/if}
{/snippet}

<div class="panel-page">
  <h1>Settings</h1>

  <section>
    <h2>Appearance</h2>
    <div class="actions" role="group" aria-label="Appearance">
      {#each [['light', 'Light'], ['dark', 'Dark'], ['system', 'Match my device']] as [value, label]}
        <button class={['btn', { primary: app.settings.theme === value }]} aria-pressed={app.settings.theme === value} onclick={() => run('theme', async () => { await app.saveSettings({ theme: value }); return ''; })}>{label}</button>
      {/each}
    </div>
    {@render result('theme')}
  </section>

  <section>
    <h2>Studying</h2>
    <label class="row"><span>New cards per day <small>for each deck</small></span>
      <input type="number" min="0" max="1000" value={app.settings.new_per_day}
        onchange={(e) => { const n = e.currentTarget.valueAsNumber; if (Number.isInteger(n)) save({ new_per_day: n }); }} /></label>
    <label class="row"><span>Daily goal <small>cards a day, all decks together; 0 for no goal</small></span>
      <input type="number" min="0" max="1000" value={app.settings.daily_goal}
        onchange={(e) => { const n = e.currentTarget.valueAsNumber; if (Number.isInteger(n)) save({ daily_goal: n }); }} /></label>
    <label class="row"><span>Show the reading before flipping <small>makes cards easier</small></span>
      <input type="checkbox" checked={app.settings.show_reading} onchange={(e) => save({ show_reading: e.currentTarget.checked })} /></label>
    <label class="row"><span>Furigana on example sentences <small>Japanese</small></span>
      <input type="checkbox" checked={app.settings.furigana} onchange={(e) => save({ furigana: e.currentTarget.checked })} /></label>
    <label class="row"><span>Explain words in Japanese too <small>on the Dictionary page and the back of cards{#if app.managesPacks && !app.packs.some((p: any) => p.id === 'japanese-explanations' && p.installed)}. Needs <a href="/dictionary#dictionaries">Explanations in Japanese</a>{/if}</small></span>
      <input type="checkbox" checked={app.settings.explanations} onchange={(e) => save({ explanations: e.currentTarget.checked })} /></label>
    {@render result('study')}
  </section>

  <section>
    <h2>Japanese voice</h2>
    {#if voices.length}
      <div class="actions">
        <select aria-label="Japanese voice" value={app.settings.voice === 'off' ? 'off' : (voices.find((v) => v.id === app.settings.voice) ?? voices[0]).id}
          onchange={(e) => { const voice = e.currentTarget.value; run('voice', async () => { await app.saveSettings({ voice }); return 'Saved'; }); }}>
          {#each voices as v}<option value={v.id}>{v.name}</option>{/each}
          <option value="off">This device's own voice</option>
        </select>
        <button class="btn" onclick={tryVoice}><SpeakerIcon /> Listen</button>
      </div>
      <p><small>Voices: {[...new Set(voices.map((v) => v.credit))].join(', ')}. Words follow the pitch accent marks when the Pitch accent add-on is installed.</small></p>
    {:else if app.accounts}<p>Kotobako is using this device's own voice.</p>
    {:else}
      <p>Kotobako is using this device's own voice. For a natural voice with the right pitch accent, open COEIROINK on the computer Kotobako runs on, or put the path of its folder in <code>voice-engine.txt</code> next to Start Kotobako.cmd so it starts by itself.</p>
    {/if}
    {@render result('voice')}
  </section>

  {#if phone}
    <section>
      <h2>Phone</h2>
      {#if !phone.local}
        <p>This device is signed in. The password can only be changed on the computer Kotobako runs on.</p>
      {:else}
        <p>{phone.set ? 'A password is set, so other devices on your Wi-Fi can sign in.' : 'Choose a password to use Kotobako on your phone. This computer never asks for it.'}</p>
        <form class="actions" onsubmit={(e) => { e.preventDefault(); setPassword(newPassword); }}>
          <input type="password" autocomplete="new-password" minlength="6" placeholder={phone.set ? 'New password' : 'At least 6 characters'} aria-label="Password" bind:value={newPassword} />
          <button class="btn" disabled={busy || newPassword.length < 6}>{phone.set ? 'Change password' : 'Set password'}</button>
          {#if phone.set}<button type="button" class="btn danger" disabled={busy} onclick={() => setPassword(null)}>Remove</button>{/if}
        </form>
        {#if phone.set}
          {#if phone.listening}
            <p>On your phone, connected to the same Wi-Fi, open:<br><strong>{phone.addresses[0] ?? 'this computer isn\'t on a network'}</strong></p>
            <p><small>If it doesn't load, {#if phone.addresses.length > 1}try {new Intl.ListFormat('en', { type: 'disjunction' }).format(phone.addresses.slice(1))}, or {/if}allow Kotobako (Node.js) on private networks in Windows Firewall. Traffic isn't encrypted, so use this only on Wi-Fi you trust.</small></p>
          {:else}<p>Start Kotobako with <strong>npm start</strong> or <strong>Start Kotobako.cmd</strong> to reach it from your phone.</p>{/if}
        {/if}
      {/if}
      {@render result('phone')}
    </section>
  {/if}

  <section>
    <h2>Activity</h2>
    <label class="row"><span>Record what I do in Kotobako <small>for a look back later</small></span>
      <input type="checkbox" checked={app.settings.record_activity} onchange={(e) => { const record_activity = e.currentTarget.checked; run('activity', async () => { await app.saveSettings({ record_activity }); return 'Saved'; }); }} /></label>
    <p>Keeps your study time, the study mode of each answer, words you play, kanji you open and searches that find nothing. It stays {app.accounts ? 'in your account' : 'on this computer'} and in your own backups.</p>
    {#if activity?.since}
      <p>Since {new Date(`${activity.since}T00:00`).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })}: {length(activity.seconds)} of study, {many(activity.listened, 'word')} played, {many(activity.kanji, 'kanji page')} opened, {many(activity.missed, 'search', 'searches')} with no result.</p>
    {/if}
    <div class="actions"><button class="btn danger" disabled={busy} onclick={deleteActivity}>Delete the record</button></div>
    {@render result('activity')}
  </section>

  <section>
    <h2>Backup</h2>
    <p>Saves your decks, cards, review history, known words and settings in one file. Dictionaries aren't included, because you can download them again. To save a single deck, go to <a href="/decks">Decks</a>.</p>
    <div class="actions">
      <a class="btn" href="/api/backup" download onclick={() => { if (second) second.downloaded = Date.now(); }}>Download backup</a>
      <label class="btn">Restore a backup<input type="file" accept=".json,application/json" onchange={restore} disabled={busy} /></label>
    </div>
    {@render result('backup')}
    {#if second && !second.on}<p>{second.downloaded ? `Last downloaded: ${new Date(second.downloaded).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Not downloaded yet.'} To have your cards somewhere else than on this computer, press Download backup on your phone, or copy the file to a USB stick.</p>{/if}
    {#if app.accounts}<p>Kotobako also saves a copy on the server after days you use it, and keeps the last 7.</p>
    {:else}<p>Kotobako also saves a copy every day you use it, in the <code>backups</code> folder, and keeps the last 20.</p>{/if}
    {#if copies.length}
      <details><summary>Automatic copies ({copies.length})</summary>
        {#each copies as c (c.name)}
          <div class="row"><span>{new Date(c.made).toLocaleString()} <small>{REASONS[c.reason] ?? c.reason}</small></span>
            <button class="btn" disabled={busy} onclick={() => restoreCopy(c)}>Restore</button></div>
        {/each}
      </details>
    {/if}
    {@render result('copies')}

    {#if second}
      <h3>Second backup folder</h3>
      {#if second.on}
        {#if second.folder}<p class="path">{second.folder}</p>{/if}
        <p>{second.saved ? `Last checked and up to date: ${new Date(second.saved).toLocaleString()}` : 'No copy saved yet'}</p>
        {#if second.error && notice?.where !== 'folder'}<p class="notice bad">{second.error.replace(/[^?.]$/, '$&.')} Kotobako tries again every hour.</p>{/if}
        <div class="actions">
          <button class="btn" disabled={busy} onclick={saveSecond}>Save a copy now</button>
          {#if second.local}<button class="btn danger" disabled={busy} onclick={() => chooseFolder(null)}>Stop using this folder</button>{/if}
        </div>
      {:else if second.local}
        <p>The copies above are on this computer only. Choose a folder in the cloud or on another drive, and Kotobako keeps the last 20 days there too. To use one, open it with <strong>Restore a backup</strong>.</p>
        <form class="actions" onsubmit={(e) => { e.preventDefault(); chooseFolder(newFolder); }}>
          <input class="folder" bind:value={newFolder} placeholder="D:\Kotobako backups" aria-label="Second backup folder" spellcheck="false" autocomplete="off" />
          <button class="btn" disabled={busy || !newFolder.trim()}>Use this folder</button>
        </form>
      {:else}<p>You can choose one in Settings on the computer Kotobako runs on.</p>{/if}
      {@render result('folder')}
    {/if}
  </section>

  <section>
    <h2>Anki</h2>
    <p>Uses the current deck: <strong>{app.deck?.name ?? '…'}</strong>. Words, readings, meanings, examples and your notes are carried over; review progress isn't.</p>
    <div class="actions">
      <a class="btn" href="/api/anki?deck_id={app.deckId}" download>Export for Anki</a>
      <label class="btn">Import a text file<input type="file" accept=".txt,.csv,.tsv,.apkg" onchange={openAnki} /></label>
    </div>
    {#if anki}
      <div class="table"><table>
        <thead><tr>{#each anki.columns as name, i}<th>{name}
          <select bind:value={fields[i]} aria-label="Use {name} as"><option value="">Skip</option>{#each FIELDS as f}<option value={f}>{LABELS[f]}</option>{/each}</select></th>{/each}</tr></thead>
        <tbody>{#each anki.rows.slice(0, 4) as row}<tr>{#each row as cell}<td class="jp">{cell.slice(0, 60)}</td>{/each}</tr>{/each}</tbody>
      </table></div>
      <div class="actions">
        <button class="btn primary" onclick={importAnki} disabled={busy || !fields.includes('word')}>{busy ? 'Adding…' : `Add ${anki.rows.length} cards`}</button>
        <button class="btn" onclick={() => anki = null}>Cancel</button>
      </div>
    {/if}
    {@render result('anki')}
  </section>

  <section>
    <h2>Deleted cards</h2>
    {#each cardTrash.slice(0, 50) as c (c.id)}
      <div class="row"><span><span class="jp">{c.word}</span> <small>{c.meaning} · {c.deck}</small></span>
        <div class="actions"><button class="btn" onclick={() => restoreCard(c)} disabled={busy}>Restore</button>
          <button class="btn danger" onclick={() => purgeCards(c)} disabled={busy}>Delete forever</button></div></div>
    {:else}<p>Nothing here.</p>{/each}
    {#if cardTrash.length > 50}<p>…and {cardTrash.length - 50} older ones</p>{/if}
    {#if cardTrash.length > 1}<div class="actions"><button class="btn danger" onclick={() => purgeCards()} disabled={busy}>Empty the trash</button></div>{/if}
    {@render result('cards')}
  </section>

  <section>
    <h2>Deleted decks</h2>
    {#each trash as d (d.id)}
      <div class="row"><span>{d.name} <small>{d.cards} cards</small></span>
        <div class="actions"><button class="btn" onclick={() => restoreDeck(d)} disabled={busy}>Restore</button>
          <button class="btn danger" onclick={() => purge(d)} disabled={busy}>Delete forever</button></div></div>
    {:else}<p>Nothing here.</p>{/each}
    {@render result('trash')}
  </section>
  <p><a class="btn" href="/about">About Kotobako and credits</a></p>
</div>

<style>
  p a { color:var(--ctp-blue); }
  h3 { margin:20px 0 6px; padding-top:16px; border-top:1px solid var(--ctp-surface0); font-size:15px; font-weight:600; color:var(--ctp-text); }
  .actions + p { margin-top:10px; }
  .folder { flex:1; min-width:200px; }
  .path { align-self:center; overflow-wrap:anywhere; }
  p.path { color:var(--ctp-text); }
  label.btn input { position:absolute; opacity:0; width:1px; height:1px; }
  label.btn:focus-within { outline:2px solid var(--ctp-mauve); }
  input[type=number] { width:80px; }
  .table { overflow-x:auto; margin-top:10px; }
  table { border-collapse:collapse; font-size:13px; }
  th, td { border:1px solid var(--ctp-surface1); padding:5px 8px; text-align:left; vertical-align:top; }
  th select { display:block; margin-top:4px; }
</style>
