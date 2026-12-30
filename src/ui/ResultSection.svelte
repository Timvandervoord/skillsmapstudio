<!--
  What the skills profile and the gap analysis have in common: choices, a summary, and then the result.
  Without something to show, there is only an explanation of what the mapping needs first.
-->
<script lang="ts" generics="Need extends GapNeed">
  import type { Snippet } from 'svelte';
  import type { GapNeed } from '../state/gap-needs';
  import type { Report } from '../state/report-printing.svelte';
  import type { Session } from '../state/session.svelte';
  import { keepFocus } from './focus';
  import Icon, { type IconName } from './Icon.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    /** What the button prints. */
    report: Report;
    icon: IconName;
    intro: string;
    needs: readonly Need[];
    needTexts: Record<Need, { reason: string; link: string }>;
    choices: Snippet;
    summary: Snippet;
    /** The list or table. */
    children: Snippet;
    /** Next to the list when there is room, and otherwise below it. */
    chart: Snippet;
  }

  let { session, report, icon, intro, needs, needTexts, choices, summary, children, chart }: Props =
    $props();
  const id = $props.id();

  const needPlaces = { skills: '#skills', roles: '#mapping', ratings: '#mapping' };
  const canShow = $derived(needs.length === 0);

  let element: HTMLElement;
  let chartHeight = $state(0);

  // Undo and redo can move the row with the focus, or take away everything that was here. This runs
  // before the page changes.
  $effect.pre(() => {
    void session.document.map;
    void keepFocus(element);
  });
</script>

<div bind:this={element} class="content">
  {#if canShow}
    <p class="intro">{intro}</p>
  {/if}

  <div class={{ columns: canShow, [report]: canShow }}>
    <div class="list">
      {#if canShow}
        {@render choices()}
      {/if}

      <!-- Always there, because screen readers only announce what changes in an existing element -->
      <div id="{id}-summary" class="summary" role="status">
        {#if canShow}
          {@render summary()}
        {/if}
      </div>

      {#if canShow}
        <div>
          <!-- When there is nothing to print, the summary tells why -->
          <button
            class="button"
            type="button"
            disabled={session.printing.findObstacle(report) !== undefined}
            aria-describedby="{id}-summary"
            onkeydown={ignoreHeldEnter}
            onclick={onFirstClick(() => session.printing.print(report))}
          >
            {getTexts().reports.print}
          </button>
        </div>
        {@render children()}
      {/if}
    </div>
    {#if canShow}
      <div bind:offsetHeight={chartHeight} class="chart" style:--column-height="{chartHeight}px">
        {@render chart()}
      </div>
    {/if}
  </div>

  {#if !canShow}
    <div class="empty">
      <Icon name={icon} large />
      {#each needs as need (need)}
        <p>{needTexts[need].reason} <a href={needPlaces[need]}>{needTexts[need].link}</a>.</p>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* Its width decides what stands next to each other, because the panel can take a part of the window */
  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    padding-top: var(--space-4);
    container: result / inline-size;
  }

  .columns,
  .list,
  .chart {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    /* A row in the column with the chart would otherwise get lower than the chart */
    grid-auto-rows: max-content;
  }

  .content :global(h3) {
    margin: var(--space-4) 0 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-bold);
  }

  .intro,
  .summary {
    color: var(--color-ink-muted);
    overflow-wrap: anywhere;
  }

  .summary :global(.main-result) {
    color: var(--color-ink);
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-bold);
  }

  .chart {
    --chart-top: min(
      var(--island-height) + 2 * var(--page-margin-block),
      100dvh - var(--dock-height) - 2 * var(--page-margin-block) - var(--column-height)
    );
  }

  .chart > :global(h3) {
    margin-top: var(--heading-margin, var(--space-4));
  }

  .content :global(a) {
    color: var(--color-ink);
  }

  .columns {
    /* Here the names in the chart have letters of 11 pixels */
    --chart-column-width: 37rem;
    /* Leaves room for everything between the chart and the end of the column, so that what the user can
       press there is always in view */
    --chart-choices-room: clamp(4.5rem, var(--panel-height) - 17rem, 20rem);
  }

  /* Next to each other, with the chart in view as long as the list scrolls by. A column that is
     higher than the room between the islands and the dock first scrolls along, until its end is in view.
     It can go on a bit into the edge of the sheet, so that its start stays clear of the islands. The
     table with gaps needs more room than the list of a profile. The chart itself leaves room for its
     heading and what stands below it. */
  @container result (width >= 71rem) {
    .profile {
      grid-template-columns: minmax(0, 1fr) clamp(var(--chart-column-width), 45%, 60rem);
      column-gap: var(--space-6);
    }

    .profile > .chart {
      position: sticky;
      top: var(--chart-top);
      align-self: start;
      gap: var(--space-3);
      margin-bottom: calc(-1 * var(--space-4));
      --heading-margin: 0;
      --chart-choices-height: var(--chart-choices-room);
      --chart-height: calc(var(--panel-height) - 10rem);
    }
  }

  @container result (width >= 75.25rem) {
    .gaps {
      grid-template-columns: minmax(36.75rem, 1fr) clamp(var(--chart-column-width), 45%, 60rem);
      column-gap: var(--space-6);
    }

    .gaps > .chart {
      position: sticky;
      top: var(--chart-top);
      align-self: start;
      gap: var(--space-3);
      margin-bottom: calc(-1 * var(--space-4));
      --heading-margin: 0;
      --chart-choices-height: var(--chart-choices-room);
      --chart-height: calc(var(--panel-height) - 14rem);
    }
  }

  /* Too low to have everything below the chart in view */
  @media (height < 30rem) {
    .columns > .chart {
      position: static;
      --chart-choices-height: none;
    }
  }

  /* A container cannot continue on the next page */
  @media print {
    .content {
      container-type: normal;
    }
  }
</style>
