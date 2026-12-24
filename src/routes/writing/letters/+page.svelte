<script lang="ts">
  import { getContext } from 'svelte';
  import Letters from '#lib/components/Letters.svelte';
  import { language } from '#lib/languages/index.ts';

  const app: any = getContext('app');
  const writing = $derived(language(app.deck?.language).writing);
</script>

{#if writing}{#key writing}<Letters {writing} lang={app.deck.language} />{/key}{/if}
