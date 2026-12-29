<script lang="ts">
  import type { Session } from '../state/session.svelte';
  import Icon from './Icon.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const notices = $derived.by(() => {
    const texts = getTexts().notices;
    const { problem } = session.autosave;
    return [
      ...(problem ? [texts[problem]] : []),
      ...(session.document.isNearSizeLimit ? [texts.nearSizeLimit] : []),
    ];
  });
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<div class="notices" role="status" aria-label={getTexts().notices.label}>
  {#each notices as notice (notice)}
    <p><Icon name="exclamation-triangle" /><span>{notice}</span></p>
  {/each}
</div>

<style>
  .notices {
    display: grid;
    gap: var(--space-2);
    margin-inline: var(--page-margin-inline);
  }

  p {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    font-size: var(--font-size-small);
    background-color: var(--color-surface);
    border: 1px solid var(--color-error);
    border-radius: var(--radius-island);
  }

  p > :global(svg) {
    color: var(--color-error);
  }

  span {
    max-width: var(--text-width-notice);
  }

  p:last-child {
    margin-bottom: var(--page-margin-block);
  }
</style>
