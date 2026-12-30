<script lang="ts">
  import type { GapAnalysis, SkillGap } from '../core/gap-analysis';
  import { describeNoGaps } from './describe-gap';
  import { formatLevel } from './describe-level';
  import FoldableSkill from './FoldableSkill.svelte';
  import OutcomeLists from './OutcomeLists.svelte';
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
  <p>{noGaps}</p>
{:else}
  <ul>
    {#each withGap as { skill, gap, from, to, missingOutcomes, outcomesWithoutLevel } (skill.id)}
      <FoldableSkill {skill}>
        {#snippet name()}
          <span class="name">{skill.name}</span>
        {/snippet}
        {#snippet summary()}
          {texts.gap}
          {gap}{#if from && to}: {formatLevel(from)} → {formatLevel(to)}{/if}
        {/snippet}
        {#snippet content()}
          <OutcomeLists
            outcomes={missingOutcomes}
            {outcomesWithoutLevel}
            noOutcomes={texts.noneMissing}
            whyWithoutLevel={texts.whyWithoutLevel}
            folds
          />
        {/snippet}
      </FoldableSkill>
    {/each}
  </ul>
{/if}

<style>
  .name {
    display: block;
    hyphens: auto;
    padding: calc((var(--control-size) - 1lh) / 2) var(--item-name-padding);
  }

  p {
    color: var(--color-ink-muted);
  }
</style>
