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
  import LevelForm from './LevelForm.svelte';
  import LevelItem from './LevelItem.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const levels = $derived(session.document.map?.levels ?? []);
  const fromHigh = $derived(listFromHigh(levels));

  const feedback = untrack(() => new Feedback<LevelChange>(session));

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

<div class="levels">
  <!-- Before the list, because a level has many fields and a new one comes at the top by default -->
  <LevelForm document={session.document} {levels} {feedback} />
  <ol>
    {#each fromHigh as ranked, position (ranked.level.id)}
      <LevelItem
        document={session.document}
        {ranked}
        count={levels.length}
        refusal={feedback.findRefusal(ranked.level.id)}
        onmove={(rank, button) => void move(ranked, rank, button)}
        onremove={() => void remove(ranked, position)}
      />
    {/each}
  </ol>
</div>

<style>
  /* Its width decides how the fields stand, because the panel can take a part of the window */
  .levels {
    /* Where a field starts below its label */
    --field-top: calc(1.5 * var(--font-size-small) + var(--space-1));
    margin-top: var(--space-4);
    container-type: inline-size;
  }

  .levels :global(label) {
    display: block;
    margin-bottom: var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  .intro {
    max-width: var(--text-width);
    margin-top: var(--space-1);
    color: var(--color-text-secondary);
  }

  ol {
    margin: var(--space-6) 0 0;
    padding: 0;
    list-style: none;
  }
</style>
