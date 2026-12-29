<script lang="ts">
  import type { GapAnalysis, SkillGap } from '../core/gap-analysis';
  import type { RankedLevel } from '../core/ranking';
  import type { LearningOutcome } from '../core/schema';
  import { describeNoGaps } from './describe-gap';
  import { formatLevel } from './describe-level';
  import { getVisibleTitle } from './document-texts';
  import RowTable from './RowTable.svelte';
  import { getTexts } from './texts';

  interface Props {
    analysis: GapAnalysis;
    /** The same skills, in the order of the table. */
    skills: readonly SkillGap[];
  }

  let { analysis, skills }: Props = $props();

  const texts = $derived(getTexts().gapAnalysis);
  const noGaps = $derived(describeNoGaps(analysis, texts));
  const withGap = $derived(skills.filter(({ status }) => status === 'gap'));
</script>

<h3>{texts.missing}</h3>

{#if noGaps}
  <p class="secondary">{noGaps}</p>
{:else}
  <ul>
    {#each withGap as { skill, gap, from, to, missingOutcomes, outcomesWithoutLevel } (skill.id)}
      <li class="skill">
        <h4>{skill.name}</h4>
        <p class="secondary">
          {texts.gap}
          {gap}{#if from && to}: {formatLevel(from)} → {formatLevel(to)}{/if}
        </p>
        {#if missingOutcomes.length > 0}
          <ul>
            {#each missingOutcomes as { outcome, level, rank } (outcome.id)}
              {@render item(outcome, { level, rank })}
            {/each}
          </ul>
        {:else}
          <p>{texts.noneMissing}</p>
        {/if}
        {#if outcomesWithoutLevel.length > 0}
          <h5>{texts.withoutLevel}</h5>
          <p class="secondary">{texts.whyWithoutLevel}</p>
          <ul>
            {#each outcomesWithoutLevel as outcome (outcome.id)}
              {@render item(outcome)}
            {/each}
          </ul>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

{#snippet item(outcome: LearningOutcome, ranked?: RankedLevel)}
  <li class="outcome">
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
    max-width: var(--outcome-list-width);
    overflow-wrap: anywhere;
  }

  .skill {
    padding-block: var(--space-4);
    border-top: 1px solid var(--color-divider);
  }

  h4,
  h5 {
    margin: 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-semibold);
  }

  h5 {
    margin-top: var(--space-4);
    font-size: var(--font-size-small);
  }

  .outcome {
    margin-top: var(--space-3);
    padding-inline-start: var(--space-3);
    border-inline-start: 2px solid var(--color-divider);
  }

  .title {
    font-weight: var(--font-weight-medium);
  }

  .secondary {
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
  }
</style>
