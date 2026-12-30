<script lang="ts">
  import type { GapSide } from '../core/gap-analysis';
  import { listGapNeeds } from '../state/gap-needs';
  import type { Session } from '../state/session.svelte';
  import { describeGapChart } from './describe-chart';
  import { describeSide, describeTotals, nameRoles } from './describe-gap';
  import GapTable from './GapTable.svelte';
  import MissingOutcomes from './MissingOutcomes.svelte';
  import RadarPart from './RadarPart.svelte';
  import ResultSection from './ResultSection.svelte';
  import RoleSideFields from './RoleSideFields.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().gapAnalysis);
  const map = $derived(session.document.map);
  const { sides, result, visibleSkills, sortedSkills } = $derived(session.gapChoices);
  const roleNames = $derived(nameRoles(map?.roles ?? []));

  const totals = $derived(result?.ok ? describeTotals(result.analysis, texts) : undefined);
  const nameSide = ({ roleId, side }: GapSide) =>
    describeSide(roleNames.get(roleId) ?? '', side, getTexts().matrix);
  const ends = ['from', 'to'] as const;
</script>

<ResultSection
  {session}
  report="gaps"
  icon={sectionIcons.gaps}
  intro={texts.intro}
  needs={map ? listGapNeeds(map) : []}
  needTexts={texts.needs}
>
  {#snippet choices()}
    {#if sides}
      <div class="sides">
        {#each ends as end (end)}
          <RoleSideFields
            label={texts[end]}
            side={sides[end]}
            {roleNames}
            onrole={(roleId) => session.gapChoices.chooseRole(end, roleId)}
            onkind={(kind) => session.gapChoices.chooseKind(end, kind)}
          />
        {/each}
      </div>
    {/if}
  {/snippet}

  {#snippet summary()}
    {#if sides && totals && result?.ok}
      <p class="main-result">{totals.total}</p>
      {#each ends as end (end)}
        <p>{texts[end]}: {nameSide(sides[end])}.</p>
      {/each}
      <p>
        {totals.ratings}
        {#if result.analysis.unratedCount > 0}
          <a href="#mapping">{texts.needs.ratings.link}</a>.
        {/if}
      </p>
    {:else if sides}
      <p>{texts.sameSide}</p>
    {/if}
  {/snippet}

  {#if map && sides && result?.ok}
    <GapTable {session} {sides} {roleNames} />
    <MissingOutcomes analysis={result.analysis} skills={sortedSkills} />
  {/if}

  {#snippet chart()}
    {#if map && sides && result?.ok}
      <RadarPart
        {session}
        chart={describeGapChart(map, sides, visibleSkills, getTexts())}
        texts={texts.chart}
        withDownloads
      />
    {/if}
  {/snippet}
</ResultSection>

<style>
  .sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(var(--gap-side-width), 100%), 1fr));
    gap: var(--space-4) var(--space-6);
    max-width: calc(2 * var(--text-width) + var(--space-6));
  }
</style>
