<!-- A skill in a report, with its learning outcomes. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  /** Without `children`, there is only a name and a summary. */
  let { name, summary, children }: { name: string; summary: string; children?: Snippet } = $props();
</script>

<section>
  <h4>{name}</h4>
  <p class={{ continues: children }}>{summary}</p>
  {@render children?.()}
</section>

<style>
  section {
    padding-block: var(--space-3);
    border-top: 1px solid var(--color-divider);
  }

  h4 {
    margin: 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-semibold);
  }

  p {
    font-size: var(--font-size-small);
  }

  /* Without learning outcomes it is short, and a break in it would leave the name alone */
  section:not(:has(:global(li))) {
    break-inside: avoid;
  }

  .continues {
    break-after: avoid;
  }
</style>
