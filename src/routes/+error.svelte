<script lang="ts">
  import { page } from '$app/state';
</script>

<svelte:head><title>{page.status === 404 ? 'Page not found' : 'Something went wrong'} · Kotobako</title></svelte:head>

<div class="panel-page">
  <h1>{page.status === 404 ? 'Page not found' : 'Something went wrong'}</h1>
  <p>{page.status === 404 ? "There's nothing at this address." : page.error?.message}</p>
  <a class="btn" href="/">Go to Study</a>
</div>

<style>
  p { margin:10px 0 16px; }
</style>
