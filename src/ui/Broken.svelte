<script lang="ts">
  import { getTexts } from './texts';

  const texts = $derived(getTexts().broken);
</script>

<main class="sheet" tabindex="-1">
  <h1>{texts.heading}</h1>
  <p>{texts.work}</p>
  <p>{texts.advice}</p>
</main>

<style>
  main {
    gap: var(--space-3);
  }

  h1 {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
  }

  p {
    max-width: var(--text-width);
  }
</style>
