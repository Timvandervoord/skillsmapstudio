<!--
  What the skills profile and the gap analysis have in common: choices, a summary, and then the result.
  Without something to show, there is only an explanation of what the mapping needs first.
-->
<script lang="ts" generics="Need extends GapNeed">
  import type { Snippet } from 'svelte';
  import type { GapNeed } from '../state/gap-needs';
  import type { Session } from '../state/session.svelte';
  import { keepFocus } from './focus';
  import Icon, { type IconName } from './Icon.svelte';

  interface Props {
    session: Session;
    icon: IconName;
    intro: string;
    needs: readonly Need[];
    needTexts: Record<Need, { reason: string; link: string }>;
    choices: Snippet;
    summary: Snippet;
    children: Snippet;
  }

  let { session, icon, intro, needs, needTexts, choices, summary, children }: Props = $props();

  const needPlaces = { skills: '#skills', roles: '#mapping', ratings: '#mapping' };
  const canShow = $derived(needs.length === 0);

  let element: HTMLElement;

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
    {@render choices()}
  {/if}

  <!-- Always there, because screen readers only announce what changes in an existing element -->
  <div class="summary" role="status">
    {#if canShow}
      {@render summary()}
    {/if}
  </div>

  {#if canShow}
    {@render children()}
  {:else}
    <div class="empty">
      <Icon name={icon} large />
      {#each needs as need (need)}
        <p>{needTexts[need].reason} <a href={needPlaces[need]}>{needTexts[need].link}</a>.</p>
      {/each}
    </div>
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
  .summary {
    max-width: var(--text-width);
    color: var(--color-text-secondary);
    overflow-wrap: anywhere;
  }

  .summary :global(.main-result) {
    color: var(--color-text);
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
  }

  .content :global(a) {
    color: var(--color-accent-hover);
  }
</style>
