<script lang="ts">
  import type { RankedLevel } from '../core/ranking';
  import { hasVisibleText } from '../core/visible-text';
  import { getTexts } from './texts';

  let { ranked }: { ranked: RankedLevel } = $props();

  const texts = $derived(getTexts().levelList);
  const level = $derived(ranked.level);
  const descriptions = $derived(
    (['taskDescription', 'personDescription'] as const).filter((field) =>
      hasVisibleText(level[field]),
    ),
  );
</script>

<li>
  <h3><span class="number">{ranked.rank}</span> <span>{level.name}</span></h3>
  {#if descriptions.length > 0}
    <dl>
      {#each descriptions as field (field)}
        <div>
          <dt>{texts[field]}</dt>
          <dd>{level[field]}</dd>
        </div>
      {/each}
    </dl>
  {/if}
</li>

<style>
  li {
    padding-block: var(--space-3);
    border-top: 1px solid var(--color-track);
  }

  h3 {
    display: flex;
    align-items: baseline;
    margin: 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-bold);
    overflow-wrap: anywhere;
  }

  .number {
    flex: none;
    min-width: var(--space-6);
    font-size: var(--font-size-section);
  }

  dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2) var(--space-6);
    margin: var(--space-1) 0 0;
  }

  dt {
    color: var(--color-ink-muted);
  }

  dd {
    max-width: var(--text-width);
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  @container (width >= 34rem) {
    dl {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
