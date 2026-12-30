<script lang="ts">
  import { tick } from 'svelte';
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

  let element: HTMLElement;
  let toggle: HTMLElement;

  /**
   * Keeps what the user pressed in view when the chart above it comes or goes. Next to a list, that
   * place is only known after the browser has measured the column, which it does while it draws.
   */
  async function keepInView(find: () => HTMLElement): Promise<void> {
    await tick();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => find().scrollIntoView({ block: 'nearest' }));
    });
  }

  function toggleChoices(): void {
    isOpen = !isOpen;
    void keepInView(() => {
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
      const room =
        window.innerHeight - parseFloat(scrollPaddingTop) - parseFloat(scrollPaddingBottom);
      // Together with the skills, unless these do not fit
      return element.offsetHeight <= room ? element : toggle;
    });
  }
</script>

<div bind:this={element}>
  <button
    bind:this={toggle}
    class="control"
    type="button"
    aria-expanded={isOpen}
    aria-controls="{id}-content"
    onclick={toggleChoices}
  >
    <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
    {texts.choose}
  </button>
  <div id="{id}-content" class="content">
    {#if isOpen}
      <p>{hint}</p>
      <div class="all">
        <button
          class="button"
          type="button"
          onclick={({ currentTarget }) => {
            choices.showAll();
            void keepInView(() => currentTarget);
          }}
        >
          {texts.showAll}
        </button>
        <button
          class="button"
          type="button"
          onclick={({ currentTarget }) => {
            choices.hideAll();
            void keepInView(() => currentTarget);
          }}
        >
          {texts.hideAll}
        </button>
        <p role="status">{selection}</p>
      </div>
      <div
        class="skills"
        role="group"
        aria-label={texts.choose}
        onchange={({ target }) => {
          if (target instanceof HTMLElement) void keepInView(() => target);
        }}
      >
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

  /* Next to a list it scrolls by itself, because the column has to stay in view as a whole */
  .skills {
    display: grid;
    max-height: var(--chart-choices-height, none);
    /* Room for a ring around the choices, which would be cut off at the edge */
    margin-inline: calc(-1 * var(--space-2));
    padding-inline: var(--space-2);
    overflow-y: auto;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--chart-choice-width), 100%), 1fr));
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
