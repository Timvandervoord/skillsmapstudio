<script lang="ts">
  import type { Skill } from '../core/schema';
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
      class={['control', { replaced: isRenaming }]}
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
    border-bottom: 1px solid var(--color-divider);
  }

  /* Next to the buttons on a phone, and above them when the text is enlarged */
  .name {
    display: grid;
    flex: 1 1 7rem;
    min-width: 0;
  }

  .name > * {
    grid-area: 1 / 1;
    min-width: 0;
  }

  .name > .control {
    justify-content: start;
    padding-block: var(--space-1);
    font-size: var(--font-size-normal);
    text-align: start;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  /* Below the start of the name, because the button is much wider */
  .name > .control::after {
    inset-inline-start: var(--space-2);
    transform: none;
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
</style>
