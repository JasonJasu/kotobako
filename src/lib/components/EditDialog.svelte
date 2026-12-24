<script lang="ts">
  // Edits a card without leaving the page
  import CardHistory from './CardHistory.svelte';
  import CardForm, { draftOf } from './CardForm.svelte';

  let { card, note = false, onclose, onsaved }: { card: any; note?: boolean; onclose: () => void; onsaved: () => void } = $props();
  // svelte-ignore state_referenced_locally (each card gets its own dialog)
  let draft = $state(draftOf(card));
  let dialog: HTMLDialogElement;
  $effect(() => {
    dialog.showModal();
    if (!note) return;
    dialog.querySelector<HTMLElement>('[name=notes]')!.focus();
    dialog.querySelector('.buttons')!.scrollIntoView({ block: 'end' });
  });
</script>

<dialog bind:this={dialog} {onclose} aria-label="Edit {card.word}">
  <h2>Edit card</h2>
  <CardForm {card} bind:draft onsaved={() => { onsaved(); dialog.close(); }}>
    <button type="button" class="btn" onclick={() => dialog.close()}>Cancel</button>
  </CardForm>
  <div class="history"><CardHistory id={card.id} /></div>
</dialog>

<style>
  dialog { width:min(520px, calc(100vw - 24px)); max-height:calc(100dvh - 24px); margin:auto; padding:20px; overflow-y:auto; background:var(--ctp-mantle); border:1px solid var(--ctp-surface1); border-radius:14px; color:var(--ctp-text); }
  dialog::backdrop { background:rgba(0,0,0,.5); }
  .history { margin-top:12px; }
  h2 { margin-bottom:12px; font-size:18px; font-weight:600; }
</style>
