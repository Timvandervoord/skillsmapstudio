<script lang="ts">
  import type { ProfileSkill } from '../core/skills-profile';
  import type { Session } from '../state/session.svelte';
  import { formatLevel } from './describe-level';
  import { describeNoOutcomes } from './describe-profile';
  import FoldableSkill from './FoldableSkill.svelte';
  import OutcomeLists from './OutcomeLists.svelte';
  import { ignoreHeldEnter } from './single-press';
  import { getTexts } from './texts';

  /** `skills` has every skill, in the order of the mapping. */
  let { session, skills }: { session: Session; skills: readonly ProfileSkill[] } = $props();

  const texts = $derived(getTexts().profile);
</script>

<h3>{texts.skills}</h3>
<p class="hint">{getTexts().gapAnalysis.hint}</p>

<ul>
  {#each skills as { skill, level, outcomes, outcomesWithoutLevel } (skill.id)}
    <FoldableSkill {skill} content={level ? lists : undefined}>
      {#snippet name()}
        <button
          id="skill-{skill.id}"
          class="control item-name"
          type="button"
          aria-current={session.panel.skill?.id === skill.id ? 'true' : undefined}
          onkeydown={ignoreHeldEnter}
          onclick={() => session.panel.open(skill.id)}
        >
          {skill.name}
        </button>
      {/snippet}
      {#snippet summary()}
        {#if level}
          {getTexts().specification.level}: {formatLevel(level)}
        {:else}
          <em>{getTexts().gapAnalysis.unratedLevel}</em>
        {/if}
      {/snippet}
    </FoldableSkill>
    {#snippet lists()}
      <OutcomeLists
        {outcomes}
        {outcomesWithoutLevel}
        noOutcomes={describeNoOutcomes(skill, getTexts())}
        whyWithoutLevel={texts.whyWithoutLevel}
      />
    {/snippet}
  {/each}
</ul>

<style>
  .hint {
    color: var(--color-text-secondary);
  }

  button {
    padding-block: calc((var(--control-size) - 1lh) / 2);
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-semibold);
  }
</style>
