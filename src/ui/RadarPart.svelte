<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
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
  /** A window where a compact chart next to a list does not fit between the islands and the dock. */
  const isLow = new MediaQuery('(width >= 80rem) and (height < 55rem)');
  const result = $derived(
    layOutChart(content, measureChartText, isLow.current ? 'low' : 'compact'),
  );
  // Also when all of them are in the chart, or too few to draw it.
  const selection = $derived(
    describeSelection(content.skills.length, session.document.map?.skills.length ?? 0, getTexts()),
  );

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
    style:--chart-ratio={result.layout.width / result.layout.height}
    bind:clientWidth={boxWidth}
    {...scrolling}
  >
    <div class="chart" bind:offsetWidth={chartWidth}>
      <RadarChart layout={result.layout} title={content.title} {description} />
    </div>
  </div>
  {#if withDownloads}
    <ChartDownloads {session} {chart} />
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
    color: var(--color-ink-muted);
  }

  /* The edge shows that the chart goes on, when it does not fit. Next to a list, it gets as large as the
     height allows. Otherwise it has its own size. */
  .box {
    --own-height: calc(var(--chart-width) / var(--chart-ratio));
    box-sizing: content-box;
    width: 100%;
    max-width: min(
      clamp(
        0.83 * var(--chart-width),
        var(--chart-height, var(--own-height)) * var(--chart-ratio),
        1.4 * var(--chart-width)
      ),
      100% - 2px
    );
    overflow-x: auto;
    border: 1px solid var(--color-track);
    border-radius: var(--radius-block);
  }

  /* Smaller than this, the names would be hard to read. One pixel less than the smallest box: browsers
     round both widths apart, and a chart that fits would else still scroll by a part of a pixel. */
  .chart {
    min-width: calc(var(--chart-width) * 0.83 - 1px);
  }

  .chart > :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }
</style>
