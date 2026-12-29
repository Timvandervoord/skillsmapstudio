<script lang="ts">
  import { layOutChart } from '../core/chart-layout';
  import type { Session } from '../state/session.svelte';
  import { measureChartText } from './chart-font';
  import ChartDownloads from './ChartDownloads.svelte';
  import ChartSkills from './ChartSkills.svelte';
  import { type DescribedChart, describeSelection } from './describe-chart';
  import RadarChart from './RadarChart.svelte';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    chart: DescribedChart;
    /** What differs, because of what else is on the screen. */
    texts: { tooFewSkills: string; chooseHint: string };
    withDownloads?: boolean;
  }

  let { session, chart, texts: ownTexts, withDownloads = false }: Props = $props();

  const texts = $derived(getTexts().radarChart);
  const { chartChoices } = $derived(session);
  const { content, description } = $derived(chart);
  const result = $derived(layOutChart(content, measureChartText));
  // Also when all of them are in the chart, or too few to draw it.
  const selection = $derived(
    describeSelection(content.skills.length, session.document.map?.skills.length ?? 0, getTexts()),
  );

  let element = $state<SVGSVGElement>();
  let boxWidth = $state(0);
  let chartWidth = $state(0);
  // Only when the chart does not fit, there is something to do here: scroll with the arrow keys.
  const scrolling = $derived(
    chartWidth > boxWidth ? { role: 'group', 'aria-label': texts.scrollLabel, tabindex: 0 } : {},
  );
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
      <RadarChart layout={result.layout} title={content.title} {description} bind:element />
    </div>
  </div>
  {#if withDownloads}
    <ChartDownloads {session} chart={element} />
  {/if}
{:else}
  <p class="secondary">
    {chartChoices.status === 'too-few-skills' ? ownTexts.tooFewSkills : texts.tooManyHidden}
  </p>
{/if}

{#if chartChoices.status !== 'too-few-skills'}
  <ChartSkills {session} {selection} hint={ownTexts.chooseHint} />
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
</style>
