<script lang="ts">
  import type { Session } from '../state/session.svelte';
  import Icon from './Icon.svelte';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    /** Tells how many skills are in the chart. */
    selection: string;
    /** Tells what always has all skills. */
    hint: string;
  }

  let { session, selection, hint }: Props = $props();

  const texts = $derived(getTexts().radarChart);
  const choices = $derived(session.chartChoices);
  const skills = $derived(session.document.map?.skills ?? []);

  let isOpen = $state(false);
  const id = $props.id();
</script>

<div>
  <button
    class="control"
    type="button"
    aria-expanded={isOpen}
    aria-controls="{id}-content"
    onclick={() => (isOpen = !isOpen)}
  >
    <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
    {texts.choose}
  </button>
  <div id="{id}-content" class="content">
    {#if isOpen}
      <p>{hint}</p>
      <div class="all">
        <button class="button" type="button" onclick={() => choices.showAll()}>
          {texts.showAll}
        </button>
        <button class="button" type="button" onclick={() => choices.hideAll()}>
          {texts.hideAll}
        </button>
        <p role="status">{selection}</p>
      </div>
      <div class="skills" role="group" aria-label={texts.choose}>
        {#each skills as skill (skill.id)}
          <label>
            <input
              type="checkbox"
              bind:checked={
                () => choices.isVisible(skill.id),
                (isVisible) => choices.setVisible(skill.id, isVisible)
              }
            />
            <span>{skill.name}</span>
          </label>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .control {
    padding-inline-start: 0;
    --icon-size: var(--icon-size-small);
  }

  p {
    color: var(--color-ink-muted);
  }

  .all {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin-block: var(--space-2);
  }

  .skills {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--gap-choice-width), 100%), 1fr));
    gap: 0 var(--space-4);
  }

  /* A choice, not the name of a field */
  label {
    font-weight: var(--font-weight-normal);
    display: flex;
    gap: var(--space-2);
    align-items: start;
    min-width: 0;
    padding-block: calc((var(--control-size) - 1lh) / 2);
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  label > span {
    min-width: 0;
  }

  input {
    flex: none;
    width: var(--icon-size);
    height: var(--icon-size);
    margin: 0;
    accent-color: var(--color-ink);
  }
</style>
