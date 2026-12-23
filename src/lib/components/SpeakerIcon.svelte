<script lang="ts">
  let { off = false }: { off?: boolean } = $props();
</script>

<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 9v6h4l5 4V5L8 9z" />
  {#if off}<path d="M17 9l5 6M22 9l-5 6" />{:else}<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />{/if}
</svg>
