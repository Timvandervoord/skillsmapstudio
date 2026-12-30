<script lang="ts">
  import type { Skill } from '../core/schema';
  import { hasVisibleText } from '../core/visible-text';
  import { findNewPosition } from '../state/skill-list';
  import type { Session } from '../state/session.svelte';
  import { describeRefusal, type Refusal as RefusalReason } from './describe-refusal';
  import Icon, { type IconName } from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import SkillNameField from './SkillNameField.svelte';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    skill: Skill;
    position: number;
    count: number;
    /** Why moving or removing this skill did not work. */
    refusal: RefusalReason | undefined;
    /** The user begins something with this skill. Moving and removing have their own. */
    onstart: () => void;
    onmove: (position: number, button: HTMLElement) => void;
    onremove: () => void;
  }

  let { session, skill, position, count, refusal, onstart, onmove, onremove }: Props = $props();

  const texts = $derived(getTexts().skillList);
  const isOpen = $derived(session.panel.skill?.id === skill.id);
  const refusalId = $props.id();

  let isRenaming = $state(false);
  let renameButton: HTMLElement;

  /** A press would first take the focus from the field, which closes it, and then open it again. */
  function keepFocus(event: MouseEvent): void {
    if (isRenaming) event.preventDefault();
  }

  function toggleRenaming(): void {
    onstart();
    // Moving the focus is what closes the field.
    if (isRenaming) renameButton.focus();
    else isRenaming = true;
  }
</script>

{#snippet moveButton(icon: IconName, label: string, next: number | undefined)}
  <!-- Not `disabled`, because at the end of the list the focus would get lost -->
  <button
    class="control"
    type="button"
    title={label}
    aria-label="{label}: {skill.name}"
    aria-disabled={next === undefined}
    onclick={({ currentTarget }) => {
      if (next !== undefined) onmove(next, currentTarget);
    }}
  >
    <Icon name={icon} />
  </button>
{/snippet}

<li data-skill={skill.id}>
  <div class="name">
    <!-- Stays there while renaming, so that the row keeps its height -->
    <button
      id="skill-{skill.id}"
      class={['control', 'item-name', { replaced: isRenaming }]}
      type="button"
      aria-current={isOpen ? 'true' : undefined}
      onkeydown={ignoreHeldEnter}
      onclick={() => {
        onstart();
        session.panel.open(skill.id);
      }}
    >
      {skill.name}
    </button>
    {#if isRenaming}
      <div class="editor">
        <SkillNameField
          document={session.document}
          {skill}
          onfinish={() => renameButton.focus()}
          onleave={() => (isRenaming = false)}
        />
      </div>
    {/if}
  </div>
  {#if hasVisibleText(skill.description)}
    <p class="description">{skill.description}</p>
  {/if}
  <div class="buttons">
    <button
      bind:this={renameButton}
      class="control"
      type="button"
      title={texts.rename}
      aria-label="{texts.rename}: {skill.name}"
      aria-pressed={isRenaming}
      onmousedown={keepFocus}
      onkeydown={ignoreHeldEnter}
      onclick={onFirstClick(toggleRenaming)}
    >
      <Icon name="pencil" />
    </button>
    {@render moveButton('arrow-up', texts.moveUp, findNewPosition(position, count, 'up'))}
    {@render moveButton('arrow-down', texts.moveDown, findNewPosition(position, count, 'down'))}
    <button
      class="control"
      type="button"
      title={texts.remove}
      aria-label="{texts.remove}: {skill.name}"
      aria-describedby={refusalId}
      onkeydown={ignoreHeldEnter}
      onclick={onFirstClick(onremove)}
    >
      <Icon name="trash" />
    </button>
  </div>
  <Refusal
    id={refusalId}
    text={refusal && describeRefusal(refusal, 'skill', getTexts())}
    floating="end"
  />
</li>

<style>
  li {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-2);
    align-items: start;
    justify-content: end;
    padding-block: var(--space-1);
    border-bottom: 1px solid var(--color-track);
  }

  /* Next to the buttons on a phone, and above them when the text is enlarged */
  .name {
    display: grid;
    flex: 1 1 7rem;
    min-width: 0;
    /* The name itself stands below the heading, and the room around it beside that */
    margin-inline-start: calc(-1 * var(--item-name-padding));
  }

  .name > * {
    grid-area: 1 / 1;
    min-width: 0;
  }

  .name > .control {
    padding-block: var(--space-1);
    font-size: var(--font-size-normal);
  }

  .replaced {
    visibility: hidden;
  }

  .editor {
    position: relative;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
  }

  /* Below the name and the buttons. A long one is cut off, and complete in the specification. */
  .description {
    display: -webkit-box;
    flex: 1 0 100%;
    order: 1;
    min-width: 0;
    margin-bottom: var(--space-1);
    overflow: hidden;
    color: var(--color-ink-muted);
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  /* In columns: the name, the description and the buttons */
  @container (width >= 48rem) {
    li {
      display: grid;
      grid-template-columns: clamp(14rem, 28%, 22rem) minmax(0, 1fr) auto;
      gap: 0 var(--space-4);
    }

    /* The first line of a long name stands on the same height as the description and the buttons */
    .name > .control {
      padding-block: calc((var(--control-size) - 1lh) / 2);
    }

    .description {
      order: 0;
      margin-block: calc((var(--control-size) - 1lh) / 2);
    }

    .buttons {
      grid-column: 3;
    }
  }
</style>
