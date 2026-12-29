<script lang="ts">
  import { layOutChart } from '../core/chart-layout';
  import type { ImageType } from '../core/file-name';
  import type { GapSide } from '../core/gap-analysis';
  import type { Id } from '../core/schema';
  import type { GapEnd } from '../state/gap-choices.svelte';
  import type { Session } from '../state/session.svelte';
  import { measureChartText } from './chart-font';
  import ChartSkills from './ChartSkills.svelte';
  import { describeEnd, describeSelection } from './describe-gap';
  import { getVisibleTitle } from './document-texts';
  import RadarChart from './RadarChart.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    sides: Record<GapEnd, GapSide>;
    roleNames: ReadonlyMap<Id, string>;
  }

  let { session, sides, roleNames }: Props = $props();

  const texts = $derived(getTexts().gapAnalysis.chart);
  const choices = $derived(session.gapChoices);
  const map = $derived(session.document.map);
  const total = $derived(choices.sortedSkills.length);
  const visible = $derived(choices.visibleSkills);
  const { chartChoices, chartExport } = $derived(session);

  const title = $derived(getVisibleTitle(map?.title ?? '', getTexts().mapping));
  // The kind of rating comes first, because a long name is cut off.
  const nameEnd = (end: GapEnd) =>
    `${describeEnd(end, sides[end].side, getTexts())}: ${roleNames.get(sides[end].roleId) ?? ''}`;
  const selection = $derived(describeSelection(visible.length, total, texts));
  const result = $derived(
    layOutChart(
      {
        title,
        from: nameEnd('from'),
        to: nameEnd('to'),
        selection: visible.length < total ? selection : undefined,
        levelsHeading: texts.levels,
        unrated: getTexts().matrix.unrated,
        levels: map?.levels ?? [],
        skills: visible,
      },
      measureChartText,
    ),
  );
  const description = $derived(
    `${texts.compares} ${nameEnd('from')}. ${nameEnd('to')}. ${selection}. ${texts.unratedGap}`,
  );

  let chart = $state<SVGSVGElement>();
  let boxWidth = $state(0);
  let chartWidth = $state(0);
  // Only when the chart does not fit, there is something to do here: scroll with the arrow keys.
  const scrolling = $derived(
    chartWidth > boxWidth ? { role: 'group', 'aria-label': texts.scrollLabel, tabindex: 0 } : {},
  );

  const id = $props.id();
  const imageTypes: readonly ImageType[] = ['png', 'svg'];

  function save(type: ImageType): void {
    if (chart) void chartExport.save(chart, type);
  }
</script>

<h3>{texts.heading}</h3>

{#if result.ok}
  {#if chartChoices.isCrowded}
    <p class="secondary">{texts.crowded}</p>
  {/if}
  <!-- In rem, so that the chart grows along with the text of the page -->
  <div
    class="box"
    style:--chart-width="{result.layout.width / 16}rem"
    bind:clientWidth={boxWidth}
    {...scrolling}
  >
    <div class="chart" bind:offsetWidth={chartWidth}>
      <RadarChart layout={result.layout} {title} {description} bind:element={chart} />
    </div>
  </div>
  <div class="save">
    <div class="buttons">
      {#each imageTypes as type (type)}
        <button
          class="button"
          type="button"
          aria-describedby="{id}-failure"
          onkeydown={ignoreHeldEnter}
          onclick={onFirstClick(() => save(type))}
        >
          {type === 'png' ? texts.savePng : texts.saveSvg}
        </button>
      {/each}
    </div>
    <Refusal id="{id}-failure" text={chartExport.error && texts.failures[chartExport.error]} />
  </div>
{:else}
  <p class="secondary">
    {chartChoices.status === 'too-few-skills' ? texts.tooFewSkills : texts.tooManyHidden}
  </p>
{/if}

{#if chartChoices.status !== 'too-few-skills'}
  <ChartSkills {session} {selection} />
{/if}

<style>
  .secondary {
    max-width: var(--text-width);
    color: var(--color-text-secondary);
  }

  /* The edge shows that the chart goes on, when it does not fit */
  .box {
    box-sizing: content-box;
    max-width: min(var(--chart-width), 100% - 2px);
    overflow-x: auto;
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-island);
  }

  /* Smaller than this, the names would be hard to read */
  .chart {
    min-width: calc(var(--chart-width) * 0.85);
  }

  .chart > :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
