<!-- The learning outcomes of a skill to read: those with a level, and apart from them those without. -->
<script lang="ts">
  import type { RankedLevel, RankedOutcome } from '../core/ranking';
  import type { LearningOutcome } from '../core/schema';
  import { formatLevel } from './describe-level';
  import { getVisibleTitle } from './document-texts';
  import RowTable from './RowTable.svelte';
  import { getTexts } from './texts';

  interface Props {
    /** From low to high. */
    outcomes: readonly RankedOutcome[];
    outcomesWithoutLevel: readonly LearningOutcome[];
    /** What it says when no learning outcome has a level. */
    noOutcomes: string;
    whyWithoutLevel: string;
  }

  let { outcomes, outcomesWithoutLevel, noOutcomes, whyWithoutLevel }: Props = $props();
</script>

{#if outcomes.length > 0}
  <ul>
    {#each outcomes as { outcome, level, rank } (outcome.id)}
      {@render item(outcome, { level, rank })}
    {/each}
  </ul>
{:else}
  <p class="secondary message">{noOutcomes}</p>
{/if}
{#if outcomesWithoutLevel.length > 0}
  <h5>{getTexts().gapAnalysis.withoutLevel}</h5>
  <p class="secondary reason">{whyWithoutLevel}</p>
  <ul>
    {#each outcomesWithoutLevel as outcome (outcome.id)}
      {@render item(outcome)}
    {/each}
  </ul>
{/if}

{#snippet item(outcome: LearningOutcome, ranked?: RankedLevel)}
  <li>
    <p class="title">{getVisibleTitle(outcome.title, getTexts().specification)}</p>
    {#if ranked}
      <p class="secondary">{getTexts().specification.level}: {formatLevel(ranked)}</p>
    {/if}
    {#if outcome.rows.length > 0}
      <RowTable rows={outcome.rows} />
    {/if}
  </li>
{/snippet}

<style>
  /* Its width decides how the rows stand, because the panel can take a part of the window */
  ul {
    container-type: inline-size;
  }

  h5 {
    margin: var(--space-4) 0 0;
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-semibold);
  }

  li {
    margin-top: var(--space-3);
    padding-inline-start: var(--space-3);
    border-inline-start: 2px solid var(--color-divider);
  }

  .title {
    font-weight: var(--font-weight-medium);
  }

  .message {
    padding-inline-start: var(--message-indent, 0);
  }

  .secondary {
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
  }

  @media print {
    /* A container cannot continue on the next page */
    ul {
      container-type: normal;
    }

    /* Only one that is longer than a page still breaks */
    li {
      break-inside: avoid;
    }

    h5,
    .reason,
    li > p:not(:last-child) {
      break-after: avoid;
    }
  }
</style>
