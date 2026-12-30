<!-- A learning outcome to read on the screen. Its rows are folded away at first. -->
<script lang="ts">
  import type { RankedLevel } from '../core/ranking';
  import type { LearningOutcome } from '../core/schema';
  import { formatLevel } from './describe-level';
  import { getVisibleTitle } from './document-texts';
  import Icon from './Icon.svelte';
  import RowTable from './RowTable.svelte';
  import { getTexts } from './texts';

  let { outcome, ranked }: { outcome: LearningOutcome; ranked: RankedLevel | undefined } = $props();

  const texts = $derived(getTexts().specification);
  const title = $derived(getVisibleTitle(outcome.title, texts));
  const id = $props.id();

  let isOpen = $state(false);
</script>

<li>
  <div class="header">
    {#if outcome.rows.length > 0}
      <button
        class="control"
        type="button"
        aria-expanded={isOpen}
        aria-controls="{id}-content"
        onclick={() => (isOpen = !isOpen)}
      >
        <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
        <span>{title}</span>
      </button>
    {:else}
      <p class="title">{title}</p>
    {/if}
    {#if ranked}
      <p class="level">{texts.level}: {formatLevel(ranked)}</p>
    {/if}
  </div>
  {#if outcome.rows.length > 0}
    <div id="{id}-content" class="content">
      {#if isOpen}
        <RowTable rows={outcome.rows} />
      {/if}
    </div>
  {/if}
</li>

<style>
  li {
    border-top: 1px solid var(--color-track);
  }

  /* The level stands next to the title when there is room */
  .header {
    --line-padding: calc((var(--control-size) - 1lh) / 2);
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-3);
    padding-bottom: var(--space-2);
  }

  .control,
  .title {
    flex: 1 1 14rem;
    min-width: 0;
    padding: var(--line-padding) var(--space-2) var(--line-padding) 0;
    font-weight: var(--font-weight-medium);
    /* A level below it stays close */
    margin-bottom: calc(-1 * var(--space-2));
  }

  .control {
    align-items: start;
    justify-content: start;
    --icon-size: var(--icon-size-small);
  }

  /* On the first line of a long title */
  .control > :global(svg) {
    height: 1lh;
  }

  .control > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* In line with the titles that have a button */
  .title,
  .level,
  .content {
    padding-inline-start: calc(var(--icon-size-small) + var(--space-2));
  }

  .level {
    padding-block: var(--line-padding) 0;
    color: var(--color-ink-muted);
  }

  .content:not(:empty) {
    padding-bottom: var(--space-3);
  }
</style>
