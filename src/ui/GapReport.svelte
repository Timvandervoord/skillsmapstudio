<script lang="ts">
  import { layOutChart } from '../core/chart-layout';
  import type { RankedLevel } from '../core/ranking';
  import type { SkillsMap } from '../core/schema';
  import type { GapEnd } from '../state/gap-choices.svelte';
  import type { Session } from '../state/session.svelte';
  import { measureChartText } from './chart-font';
  import { describeGapChart } from './describe-chart';
  import {
    describeEnd,
    describeNoGaps,
    describeSide,
    describeTotals,
    nameRoles,
  } from './describe-gap';
  import { formatLevel } from './describe-level';
  import { getVisibleTitle } from './document-texts';
  import OutcomeLists from './OutcomeLists.svelte';
  import RadarChart from './RadarChart.svelte';
  import Report from './Report.svelte';
  import ReportSkill from './ReportSkill.svelte';
  import { getTexts } from './texts';

  let { session, map }: { session: Session; map: SkillsMap } = $props();

  const texts = $derived(getTexts().gapAnalysis);
  const { sides, result, visibleSkills, sortedSkills } = $derived(session.gapChoices);
  const roleNames = $derived(nameRoles(map.roles));
  const ends = ['from', 'to'] as const;
  const nameRole = (end: GapEnd) => (sides && roleNames.get(sides[end].roleId)) ?? '';

  const analysis = $derived(result?.ok ? result.analysis : undefined);
  const totals = $derived(analysis && describeTotals(analysis, texts));
  const noGaps = $derived(analysis && describeNoGaps(analysis, texts));
  const chart = $derived(sides && describeGapChart(map, sides, visibleSkills, getTexts()));
  const drawing = $derived(chart && layOutChart(chart.content, measureChartText));
</script>

{#if sides && analysis && totals && chart}
  <Report
    title={getVisibleTitle(map.title, getTexts().mapping)}
    name={getTexts().reports.gaps}
    facts={ends.map((end) => ({
      label: texts[end],
      value: describeSide(nameRole(end), sides[end].side, getTexts().matrix),
    }))}
  >
    <h3>{getTexts().radarChart.heading}</h3>
    {#if drawing?.ok}
      <div class="chart">
        <RadarChart
          layout={drawing.layout}
          title={chart.content.title}
          description={chart.description}
        />
      </div>
    {:else}
      <p>
        {session.chartChoices.status === 'too-few-skills'
          ? getTexts().reports.tooFewSkills
          : getTexts().reports.tooManyHidden}
      </p>
    {/if}

    <div class="table-start">
      <h3>{texts.table}</h3>
      <p>{totals.total}</p>
      <p>{totals.ratings}</p>
    </div>
    <table>
      <thead>
        <tr>
          <th scope="col" class="skill">{texts.skill}</th>
          <th scope="col" class="gap">{texts.gap}</th>
          {#each ends as end (end)}
            <!-- In full above. Here it stays short, because it comes back on every page. -->
            <th scope="col">
              {describeEnd(end, sides[end].side, getTexts())}:
              <span class="name">{nameRole(end)}</span>
            </th>
          {/each}
          <th scope="col" class="status">{texts.status}</th>
        </tr>
      </thead>
      <tbody>
        {#each sortedSkills as { skill, from, to, gap, status } (skill.id)}
          <tr>
            <th scope="row">{skill.name}</th>
            <td>{gap ?? texts.unknownGap}</td>
            {@render level(from)}
            {@render level(to)}
            <td>{texts.statuses[status]}</td>
          </tr>
        {/each}
      </tbody>
    </table>

    <h3>{texts.missing}</h3>
    {#if noGaps}
      <p>{noGaps}</p>
    {:else}
      {#each sortedSkills as { skill, from, to, gap, status, missingOutcomes, outcomesWithoutLevel } (skill.id)}
        {#if status === 'gap' && from && to}
          <ReportSkill
            name={skill.name}
            summary="{texts.gap} {gap}: {formatLevel(from)} → {formatLevel(to)}"
          >
            <OutcomeLists
              outcomes={missingOutcomes}
              {outcomesWithoutLevel}
              noOutcomes={texts.noneMissing}
              whyWithoutLevel={texts.whyWithoutLevel}
            />
          </ReportSkill>
        {/if}
      {/each}
    {/if}
  </Report>
{/if}

{#snippet level(rated: RankedLevel | null)}
  <td class={{ unrated: !rated }}>{rated ? formatLevel(rated) : texts.unratedLevel}</td>
{/snippet}

<style>
  /* Together with its heading and what stands above that, this fits on the first page */
  .chart > :global(svg) {
    display: block;
    width: 100%;
    height: auto;
    max-height: 170mm;
    break-inside: avoid;
  }

  /* The browser does not keep a heading with a table. So this takes along the room for the header and
     the first row, which then stand in that room. */
  .table-start {
    --room: 50mm;
    margin-bottom: calc(var(--space-2) - var(--room));
    padding-bottom: var(--room);
    break-inside: avoid;
  }

  table {
    table-layout: fixed;
    width: 100%;
    hyphens: auto;
    border-collapse: collapse;
    font-size: var(--font-size-small);
  }

  thead {
    display: table-header-group;
    break-inside: avoid;
  }

  tr {
    break-inside: avoid;
  }

  th,
  td {
    padding: var(--space-1) var(--space-2) var(--space-1) 0;
    line-height: 1.3;
    text-align: start;
    vertical-align: top;
    border-bottom: 1px solid var(--color-track);
  }

  th {
    font-weight: var(--font-weight-bold);
  }

  thead th {
    vertical-align: bottom;
    border-color: var(--color-field-border);
  }

  .skill {
    width: 32%;
  }

  .gap {
    width: 10%;
  }

  .status {
    width: 16%;
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    font-weight: var(--font-weight-medium);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  .unrated {
    font-style: italic;
  }
</style>
