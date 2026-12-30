<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SvelteSet } from 'svelte/reactivity';
  import type { Id, LearningOutcome } from '../core/schema';
  import { getVisibleTitle } from './document-texts';
  import Icon from './Icon.svelte';
  import { getTexts } from './texts';

  interface Props {
    outcome: LearningOutcome;
    /** The learning outcomes that show more than their title. */
    unfolded: SvelteSet<Id>;
    /** What stands next to the title. */
    side: Snippet;
    children: Snippet;
  }

  let { outcome, unfolded, side, children }: Props = $props();

  const buttonId = $derived(`outcome-${outcome.id}`);
  const isOpen = $derived(unfolded.has(outcome.id));

  function toggle(): void {
    if (isOpen) unfolded.delete(outcome.id);
    else unfolded.add(outcome.id);
  }
</script>

<li>
  <div class="header">
    <h4>
      <button
        id={buttonId}
        class="control"
        type="button"
        aria-expanded={isOpen}
        aria-controls="{buttonId}-content"
        onclick={toggle}
      >
        <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
        <span>{getVisibleTitle(outcome.title, getTexts().specification)}</span>
      </button>
    </h4>
    {@render side()}
  </div>
  <div id="{buttonId}-content" class="content" role="group" aria-labelledby={buttonId}>
    {#if isOpen}
      {@render children()}
    {/if}
  </div>
</li>

<style>
  li {
    padding-block: var(--space-2);
    border-top: 1px solid var(--color-track);
  }

  .header {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    align-items: start;
    justify-content: end;
  }

  h4 {
    flex: 1 1 10rem;
    min-width: 0;
    margin: 0;
  }

  .control {
    align-items: start;
    justify-content: start;
    width: 100%;
    padding-block: calc((var(--control-size) - 1lh) / 2);
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-bold);
    --icon-size: var(--icon-size-small);
  }

  /* On the first line of a long title */
  .control > :global(svg) {
    height: 1lh;
  }

  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .content {
    padding-inline-start: var(--space-3);
  }
</style>
