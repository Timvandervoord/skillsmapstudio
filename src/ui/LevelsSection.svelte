<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { RankedLevel } from '../core/ranking';
  import type { Id } from '../core/schema';
  import type { ConfirmedResult } from '../state/ask-first';
  import { listFromHigh } from '../state/level-list';
  import type { Session } from '../state/session.svelte';
  import { describeLevelChange, type LevelChange } from './describe-level-change';
  import { Feedback } from './feedback.svelte';
  import { focusAfterLevel } from './focus';
  import Icon from './Icon.svelte';
  import LevelForm from './LevelForm.svelte';
  import LevelItem from './LevelItem.svelte';
  import LevelReader from './LevelReader.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const levels = $derived(session.document.map?.levels ?? []);
  const fromHigh = $derived(listFromHigh(levels));

  /** Only here, so that the levels are only to read again after another part or another mapping. */
  let isEditing = $state(false);
  let part: HTMLElement;
  let toggleButton: HTMLButtonElement;

  const feedback = untrack(() => new Feedback<LevelChange>(session));

  async function toggleEditing(): Promise<void> {
    feedback.clear();
    isEditing = !isEditing;
    await tick();
    if (isEditing) {
      // Editing starts at the top, far above the button. Not in a field, because on a phone that would
      // open the keyboard.
      part.focus({ preventScroll: true });
      part.scrollIntoView({ block: 'start' });
    } else {
      toggleButton.focus({ preventScroll: true });
      toggleButton.scrollIntoView({ block: 'nearest' });
    }
  }

  async function move({ level }: RankedLevel, rank: number, button: HTMLElement): Promise<void> {
    const { id, name } = level;
    feedback.clear();
    const result = await session.levelChanges.moveLevel(id, rank);
    if (result !== 'changed') return explain(id, result);
    feedback.tell({ code: 'moved', name, rank, count: levels.length });
    // Moving an element in the page can take away its focus, and so does a window with a question.
    await tick();
    button.focus();
  }

  async function remove({ level }: RankedLevel, position: number): Promise<void> {
    const { id, name } = level;
    feedback.clear();
    const result = await session.levelChanges.removeLevel(id);
    if (result !== 'changed') return explain(id, result);
    feedback.tell({ code: 'removed', name, count: levels.length });
    // First the window with the question closes, and that also moves the focus.
    await focusAfterLevel(fromHigh, position);
  }

  /** Tells at the level why nothing changed, unless the user chose that. */
  function explain(levelId: Id, result: Exclude<ConfirmedResult, 'changed'>): void {
    if (result === 'kept') return;
    feedback.refuse(levelId, result === 'busy' ? { code: 'busy' } : result.error);
  }
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<p class="visually-hidden" role="status">
  {feedback.change ? describeLevelChange(feedback.change, getTexts().levelList) : ''}
</p>

<p class="intro">{getTexts().levelList.intro}</p>

<div
  bind:this={part}
  class="levels"
  role="group"
  tabindex="-1"
  aria-label={getTexts().sections.levels.name}
>
  {#if isEditing}
    <!-- Before the list, because a level has many fields and a new one comes at the top by default -->
    <LevelForm document={session.document} {levels} {feedback} />
  {/if}
  <ol class={{ 'after-form': isEditing }}>
    {#each fromHigh as ranked, position (ranked.level.id)}
      {#if isEditing}
        <LevelItem
          document={session.document}
          {ranked}
          count={levels.length}
          refusal={feedback.findRefusal(ranked.level.id)}
          onmove={(rank, button) => void move(ranked, rank, button)}
          onremove={() => void remove(ranked, position)}
        />
      {:else}
        <LevelReader {ranked} />
      {/if}
    {/each}
  </ol>
  <!-- With a longer name for screen readers, because the panel can have a button with the same text. -->
  <button
    bind:this={toggleButton}
    class="button"
    type="button"
    aria-label="{isEditing ? getTexts().levelList.done : getTexts().levelList.edit}: {getTexts()
      .sections.levels.name}"
    onkeydown={ignoreHeldEnter}
    onclick={onFirstClick(() => void toggleEditing())}
  >
    <Icon name={isEditing ? 'check-lg' : 'pencil'} />
    {isEditing ? getTexts().levelList.done : getTexts().levelList.edit}
  </button>
</div>

<style>
  /* Its width decides how the fields stand, because the panel can take a part of the window */
  .levels {
    /* Where a field starts below its label */
    --field-top: calc(1.5 * var(--font-size-normal) + var(--space-1));
    margin-top: var(--space-4);
    container-type: inline-size;
  }

  .levels :global(label) {
    display: block;
    margin-bottom: var(--space-1);
  }

  .intro {
    margin-top: var(--space-1);
    color: var(--color-ink-muted);
  }

  ol {
    margin: 0 0 var(--space-3);
    padding: 0;
    list-style: none;
  }

  .after-form {
    margin-top: var(--space-6);
  }
</style>
