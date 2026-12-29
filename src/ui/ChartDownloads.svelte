<script lang="ts">
  import type { ImageType } from '../core/file-name';
  import type { Session } from '../state/session.svelte';
  import type { DescribedChart } from './describe-chart';
  import { drawChart } from './draw-chart';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts } from './texts';

  let { session, chart }: { session: Session; chart: DescribedChart } = $props();

  const texts = $derived(getTexts().radarChart);
  const { chartExport } = $derived(session);
  const imageTypes: readonly ImageType[] = ['png', 'svg'];
  const id = $props.id();
</script>

<div>
  <div class="buttons">
    {#each imageTypes as type (type)}
      <button
        class="button"
        type="button"
        aria-describedby="{id}-failure"
        onkeydown={ignoreHeldEnter}
        onclick={onFirstClick(() => void chartExport.save(drawChart(chart), type))}
      >
        {type === 'png' ? texts.savePng : texts.saveSvg}
      </button>
    {/each}
  </div>
  <Refusal id="{id}-failure" text={chartExport.error && texts.failures[chartExport.error]} />
</div>

<style>
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
