<script lang="ts">
  import type { GapSide } from '../core/gap-analysis';
  import { listGapNeeds } from '../state/gap-needs';
  import type { Session } from '../state/session.svelte';
  import { describeSide, describeTotals, nameRoles } from './describe-gap';
  import { keepFocus } from './focus';
  import GapSideFields from './GapSideFields.svelte';
  import GapTable from './GapTable.svelte';
  import Icon from './Icon.svelte';
  import MissingOutcomes from './MissingOutcomes.svelte';
  import RadarPart from './RadarPart.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().gapAnalysis);
  const map = $derived(session.document.map);
  const needs = $derived(map ? listGapNeeds(map) : []);
  const canCompare = $derived(needs.length === 0);
  const choices = $derived(session.gapChoices);
  const { sides, result } = $derived(choices);
  const roleNames = $derived(nameRoles(map?.roles ?? []));

  const needPlaces = { skills: '#skills', roles: '#mapping', ratings: '#mapping' };

  const totals = $derived(result?.ok ? describeTotals(result.analysis, texts) : undefined);
  const nameSide = ({ roleId, side }: GapSide) =>
    describeSide(roleNames.get(roleId) ?? '', side, getTexts().matrix);
  const ends = ['from', 'to'] as const;

  let element: HTMLElement;

  // Undo and redo can move the row with the focus, or take away everything that was here. This runs
  // before the page changes.
  $effect.pre(() => {
    void map;
    void keepFocus(element);
  });
</script>

<div bind:this={element} class="content">
  {#if sides && canCompare}
    <p class="intro">{texts.intro}</p>
    <div class="sides">
      {#each ends as end (end)}
        <GapSideFields
          label={texts[end]}
          side={sides[end]}
          {roleNames}
          onrole={(roleId) => choices.chooseRole(end, roleId)}
          onkind={(kind) => choices.chooseKind(end, kind)}
        />
      {/each}
    </div>
  {/if}

  <!-- Always there, because screen readers only announce what changes in an existing element -->
  <div class="totals" role="status">
    {#if sides && canCompare}
      {#if totals && result?.ok}
        <p class="total">{totals.total}</p>
        {#each ends as end (end)}
          <p>{texts[end]}: {nameSide(sides[end])}.</p>
        {/each}
        <p>
          {totals.ratings}
          {#if result.analysis.unratedCount > 0}
            <a href={needPlaces.ratings}>{texts.needs.ratings.link}</a>.
          {/if}
        </p>
      {:else}
        <p>{texts.sameSide}</p>
      {/if}
    {/if}
  </div>

  {#if !canCompare}
    <div class="empty">
      <Icon name={sectionIcons.gaps} large />
      {#each needs as need (need)}
        <p>{texts.needs[need].reason} <a href={needPlaces[need]}>{texts.needs[need].link}</a>.</p>
      {/each}
    </div>
  {:else if sides && result?.ok}
    <RadarPart {session} {sides} {roleNames} />
    <GapTable {session} {sides} {roleNames} />
    <MissingOutcomes analysis={result.analysis} skills={choices.sortedSkills} />
  {/if}
</div>

<style>
  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    padding-top: var(--space-4);
  }

  .content :global(h3) {
    margin: var(--space-4) 0 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-semibold);
  }

  .intro,
  .totals {
    max-width: var(--text-width);
    color: var(--color-text-secondary);
    overflow-wrap: anywhere;
  }

  .sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(var(--gap-choice-width), 100%), 1fr));
    gap: var(--space-4) var(--space-6);
    max-width: var(--text-width);
  }

  .total {
    color: var(--color-text);
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
  }

  a {
    color: var(--color-accent-hover);
  }
</style>
