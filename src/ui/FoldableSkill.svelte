<!-- A skill in a list, of which the learning outcomes are folded away at first. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Skill } from '../core/schema';
  import Icon from './Icon.svelte';
  import { getTexts } from './texts';

  interface Props {
    skill: Skill;
    /** In the heading, as high as a button and with the same space around it. */
    name: Snippet;
    /** Stays visible when the skill is folded. */
    summary: Snippet;
    /** What the button folds away. Without it, there is no button. */
    content: Snippet | undefined;
  }

  let { skill, name, summary, content }: Props = $props();

  const label = $derived(getTexts().specification.outcomes);
  const id = $props.id();

  let isOpen = $state(false);
</script>

<li data-skill={skill.id}>
  {#if content}
    <button
      class="control"
      type="button"
      title={label}
      aria-label="{label}: {skill.name}"
      aria-expanded={isOpen}
      aria-controls="{id}-content"
      onclick={() => (isOpen = !isOpen)}
    >
      <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
    </button>
  {/if}
  <div class="header">
    <h4>{@render name()}</h4>
    <p>{@render summary()}</p>
  </div>
  {#if content}
    <div id="{id}-content" class="content">
      {#if isOpen}
        {@render content()}
      {/if}
    </div>
  {/if}
</li>

<style>
  /* The first column is for the button, and stays empty for a skill without one */
  li {
    display: grid;
    grid-template-columns: var(--control-size) minmax(0, 1fr);
    padding-block: var(--space-1);
    border-top: 1px solid var(--color-track);
    overflow-wrap: anywhere;
  }

  .control {
    align-self: start;
    --icon-size: var(--icon-size-small);
  }

  .header,
  .content {
    grid-column: 2;
  }

  /* The summary stands next to the name when there is room, and otherwise below it */
  .header {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    align-items: baseline;
  }

  h4 {
    flex: 1 1 14rem;
    min-width: 0;
  }

  .header > p {
    padding-bottom: var(--space-1);
  }

  /* In line with the name, which has room around it because it can be a button */
  .header > p,
  .content {
    padding-inline-start: var(--item-name-padding);
  }

  h4 {
    margin: 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-bold);
  }

  p {
    color: var(--color-ink-muted);
  }
</style>
