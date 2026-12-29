<script lang="ts">
  import type { SvelteSet } from 'svelte/reactivity';
  import type { Id, Skill, SkillsMap } from '../core/schema';
  import { hasVisibleText } from '../core/visible-text';
  import { describeLevel } from './describe-level';
  import OutcomeSection from './OutcomeSection.svelte';
  import RowTable from './RowTable.svelte';
  import { getTexts } from './texts';

  let { map, skill, folded }: { map: SkillsMap; skill: Skill; folded: SvelteSet<Id> } = $props();

  const texts = $derived(getTexts().specification);
  const hasDescription = $derived(hasVisibleText(skill.description));
</script>

{#if hasDescription}
  <p class="description">{skill.description}</p>
{/if}
{#if skill.outcomes.length > 0}
  <h3>{texts.outcomes}</h3>
  <ul>
    {#each skill.outcomes as outcome (outcome.id)}
      <OutcomeSection {outcome} {folded}>
        {#snippet side()}
          <p class="level">
            {#if outcome.levelId !== null}{texts.level}:{/if}
            {describeLevel(map, outcome.levelId, texts)}
          </p>
        {/snippet}
        {#if outcome.rows.length > 0}
          <RowTable rows={outcome.rows} />
        {:else}
          <p class="secondary">{texts.noRows}</p>
        {/if}
      </OutcomeSection>
    {/each}
  </ul>
{:else if !hasDescription}
  <p class="secondary">{texts.empty}</p>
{/if}

<style>
  .description {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .level {
    min-width: 0;
    padding-block: var(--space-1);
    font-size: var(--font-size-small);
    line-height: 1.75;
    overflow-wrap: anywhere;
  }

  .secondary {
    color: var(--color-text-secondary);
  }
</style>
