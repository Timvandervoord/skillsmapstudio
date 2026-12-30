<script lang="ts">
  import { untrack } from 'svelte';
  import type { SvelteSet } from 'svelte/reactivity';
  import type { Id, LearningOutcome, OutcomeRow, SkillsMap } from '../core/schema';
  import { addRow, isLowestLevel, removeRow, updateOutcome } from '../core/skill-operations';
  import { createId } from '../core/skills-map';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { findNewRowType, hasExtraText } from '../state/outcome-rows';
  import { findAfterRemoval } from '../state/skill-list';
  import { listLevelOptions } from './describe-level';
  import { describeRefusal } from './describe-refusal';
  import { getVisibleTitle } from './document-texts';
  import type { SpecificationChange, Feedback } from './feedback.svelte';
  import { focusFirst } from './focus';
  import Icon from './Icon.svelte';
  import OutcomeSection from './OutcomeSection.svelte';
  import Refusal from './Refusal.svelte';
  import RowEditor from './RowEditor.svelte';
  import SelectField from './SelectField.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import TextField from './TextField.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    map: SkillsMap;
    outcome: LearningOutcome;
    unfolded: SvelteSet<Id>;
    feedback: Feedback<SpecificationChange>;
    onremove: () => void;
  }

  let { document, map, outcome, unfolded, feedback, onremove }: Props = $props();

  const texts = $derived(getTexts().specification);
  const addButtonId = $derived(`add-row-${outcome.id}`);
  const removeRefusal = $derived(feedback.findRefusal(outcome.id));
  const addRefusal = $derived(feedback.findRefusal(addButtonId));

  // Only at the start. Otherwise the fields would disappear while someone empties them.
  let showsExtra = $state(untrack(() => hasExtraText(outcome.rows)));

  function add(): void {
    const { id: outcomeId, rows } = outcome;
    const id = createId();
    const type = findNewRowType(rows);
    const result = document.change((current) => addRow(current, outcomeId, { id, type }));
    if (!result.ok) return feedback.refuse(addButtonId, result.error);
    // The learning outcome in this component is still the old one, until the page changes.
    feedback.tell({ code: 'rowAdded', count: rows.length + 1 });
    void focusFirst(`type-${id}`);
  }

  function remove(row: OutcomeRow, position: number): void {
    const remaining = outcome.rows.filter(({ id }) => id !== row.id);
    const result = document.change((current) => removeRow(current, row.id));
    if (!result.ok) return;
    feedback.tell({ code: 'rowRemoved', count: remaining.length });
    const next = findAfterRemoval(remaining, position);
    void focusFirst(next ? `type-${next.id}` : addButtonId);
  }
</script>

<OutcomeSection {outcome} {unfolded}>
  {#snippet side()}
    <button
      class="control"
      type="button"
      title={texts.removeOutcome}
      aria-label="{texts.removeOutcome}: {getVisibleTitle(outcome.title, texts)}"
      aria-describedby="{outcome.id}-refusal"
      onkeydown={ignoreHeldEnter}
      onclick={onFirstClick(onremove)}
    >
      <Icon name="trash" />
    </button>
    <Refusal
      id="{outcome.id}-refusal"
      text={removeRefusal && describeRefusal(removeRefusal, 'outcome', getTexts())}
      floating="end"
    />
  {/snippet}

  <div class="fields">
    <TextField
      {document}
      id="title-{outcome.id}"
      label={texts.title}
      value={outcome.title}
      item="outcome"
      change={(current, title) => updateOutcome(current, outcome.id, { title })}
    />
    <SelectField
      id="level-{outcome.id}"
      label={texts.level}
      value={outcome.levelId ?? ''}
      options={listLevelOptions(map, outcome.levelId, texts)}
      item="outcome"
      {feedback}
      warning={isLowestLevel(map, outcome.levelId) ? getTexts().refusals.lowestLevel : undefined}
      change={(value) =>
        document.change((current) =>
          updateOutcome(current, outcome.id, { levelId: value === '' ? null : value }),
        )}
    />
    {#if outcome.rows.length > 0}
      <label class="extra">
        <input type="checkbox" bind:checked={showsExtra} />{texts.showExtra}
      </label>
      <ol aria-label={texts.rows}>
        {#each outcome.rows as row, position (row.id)}
          <RowEditor
            {document}
            {row}
            number={position + 1}
            {showsExtra}
            {feedback}
            onremove={() => remove(row, position)}
          />
        {/each}
      </ol>
    {/if}
    <div>
      <button
        id={addButtonId}
        class="button"
        type="button"
        aria-describedby="{addButtonId}-refusal"
        onkeydown={ignoreHeldEnter}
        onclick={onFirstClick(add)}
      >
        <Icon name="plus-lg" />{texts.addRow}
      </button>
      <Refusal
        id="{addButtonId}-refusal"
        text={addRefusal && describeRefusal(addRefusal, 'row', getTexts())}
      />
    </div>
  </div>
</OutcomeSection>

<style>
  .fields,
  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .fields > .extra {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-height: var(--control-size);
    margin: 0;
    /* A choice, not the name of a field */
    font-weight: var(--font-weight-normal);
  }

  .extra > input {
    flex: none;
    width: var(--icon-size);
    height: var(--icon-size);
    margin: 0;
    accent-color: var(--color-ink);
  }
</style>
