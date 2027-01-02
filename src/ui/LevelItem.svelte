<script lang="ts">
  import { type LevelFields, updateLevel } from '../core/level-operations';
  import type { RankedLevel } from '../core/ranking';
  import { findNewRank } from '../state/level-list';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { describeRefusal, type Refusal as RefusalReason } from './describe-refusal';
  import Icon, { type IconName } from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import TextField from './TextField.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    ranked: RankedLevel;
    count: number;
    /** Why moving or removing this level did not work. */
    refusal: RefusalReason | undefined;
    onmove: (rank: number, button: HTMLElement) => void;
    onremove: () => void;
  }

  let { document, ranked, count, refusal, onmove, onremove }: Props = $props();

  const texts = $derived(getTexts().levelList);
  const level = $derived(ranked.level);
  const rank = $derived(ranked.rank);
  const refusalId = $props.id();
</script>

{#snippet textField(field: keyof LevelFields, id: string)}
  <TextField
    {document}
    {id}
    label={texts[field]}
    value={level[field]}
    item="level"
    lines={field === 'name' ? 'one' : 'growing'}
    change={(map, text) => updateLevel(map, level.id, { [field]: text })}
  />
{/snippet}

{#snippet moveButton(icon: IconName, label: string, next: number | undefined)}
  <!-- Not `disabled`, because at the end of the list the focus would get lost -->
  <button
    class="control"
    type="button"
    title={label}
    aria-label="{label}: {level.name}"
    aria-describedby={refusalId}
    aria-disabled={next === undefined}
    onclick={({ currentTarget }) => {
      if (next !== undefined) onmove(next, currentTarget);
    }}
  >
    <Icon name={icon} />
  </button>
{/snippet}

<li data-level={level.id}>
  <div class="level" role="group" aria-label="{texts.level} {rank}">
    <span class="number" aria-hidden="true">{rank}</span>
    <div class="fields">
      {@render textField('name', `name-${level.id}`)}
      {@render textField('taskDescription', `task-${level.id}`)}
      {@render textField('personDescription', `person-${level.id}`)}
    </div>
    <div class="buttons">
      {@render moveButton('arrow-up', texts.moveUp, findNewRank(rank, count, 'up'))}
      {@render moveButton('arrow-down', texts.moveDown, findNewRank(rank, count, 'down'))}
      <button
        class="control"
        type="button"
        title={texts.remove}
        aria-label="{texts.remove}: {level.name}"
        aria-describedby={refusalId}
        onkeydown={ignoreHeldEnter}
        onclick={onFirstClick(onremove)}
      >
        <Icon name="trash" />
      </button>
    </div>
    <Refusal
      id={refusalId}
      text={refusal && describeRefusal(refusal, 'level', getTexts())}
      floating="end"
    />
  </div>
</li>

<style>
  .level {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-1) var(--space-3);
    align-items: center;
    padding-block: var(--space-3);
    border-top: 1px solid var(--color-track);
  }

  .number {
    min-width: var(--space-6);
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-bold);
  }

  .fields {
    display: grid;
    grid-row: 2;
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2) var(--space-3);
    align-items: start;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
  }

  /* Above instead of below, because below the last level is the button that stops the editing */
  li:last-child :global(.floating) {
    top: auto;
    bottom: 100%;
    margin-block: 0 var(--space-2);
  }

  /* The name is short, and the two descriptions next to each other below it are not */
  @container (width >= 34rem) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .fields > :global(:first-child) {
      grid-column: 1 / -1;
    }
  }

  /* Room for everything in one row, with the number and the buttons next to the fields */
  @container (width >= 56rem) {
    .level {
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: start;
    }

    .fields {
      grid-row: auto;
      grid-column: auto;
      grid-template-columns: 2fr 3fr 3fr;
    }

    .fields > :global(:first-child) {
      grid-column: auto;
    }

    .number {
      line-height: var(--control-size);
    }

    .number,
    .buttons {
      margin-top: var(--field-top);
    }
  }
</style>
