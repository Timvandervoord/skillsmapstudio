<script lang="ts">
  import { formatRow } from '../core/format-row';
  import type { OutcomeRow } from '../core/schema';
  import { updateRow } from '../core/skill-operations';
  import { hasVisibleText } from '../core/visible-text';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { extraColumns, rowColumns } from '../state/outcome-rows';
  import type { Feedback } from './feedback.svelte';
  import Icon from './Icon.svelte';
  import SelectField from './SelectField.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import TextField from './TextField.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    row: OutcomeRow;
    /** From 1 */
    number: number;
    showsExtra: boolean;
    feedback: Feedback<unknown>;
    onremove: () => void;
  }

  let { document, row, number, showsExtra, feedback, onremove }: Props = $props();

  const texts = $derived(getTexts().specification);
  const columns = $derived(
    rowColumns.filter((column) => showsExtra || !extraColumns.includes(column)),
  );
  const types = ['responsibility', 'skill', 'knowledge'] as const;
  const typeOptions = $derived(
    types.map((type) => ({
      value: type,
      label: `${texts.types[type].letter} – ${texts.types[type].name}`,
    })),
  );

  function changeType(value: string) {
    const type = types.find((candidate) => candidate === value) ?? row.type;
    return document.change((map) => updateRow(map, row.id, { type }));
  }
</script>

<li>
  <div class="row" role="group" aria-label="{texts.row} {number}">
    <div class="header">
      <span aria-hidden="true">{texts.row} {number}</span>
      <button
        class="control"
        type="button"
        title={texts.removeRow}
        aria-label="{texts.removeRow}: {number}"
        onkeydown={ignoreHeldEnter}
        onclick={onFirstClick(onremove)}
      >
        <Icon name="trash" />
      </button>
    </div>
    <div class="fields">
      <SelectField
        id="type-{row.id}"
        label={texts.type}
        value={row.type}
        options={typeOptions}
        item="row"
        {feedback}
        change={changeType}
      />
      {#each columns as column (column)}
        <TextField
          {document}
          id="{column}-{row.id}"
          label={texts.columns[column]}
          value={row[column]}
          item="row"
          change={(map, text) => updateRow(map, row.id, { [column]: text })}
        />
      {/each}
    </div>
    <p>{hasVisibleText(formatRow(row)) ? formatRow(row) : texts.noSentence}</p>
  </div>
</li>

<style>
  .row {
    padding: var(--space-1) var(--space-3) var(--space-3);
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-button);
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-inline-end: calc(-1 * var(--space-2));
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-semibold);
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
    gap: var(--space-2) var(--space-3);
  }

  /* The name of a type is long, and may not be cut off */
  @container (width >= 24rem) {
    .fields > :global(:first-child) {
      grid-column: span 2;
    }
  }

  p {
    margin-top: var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
    font-style: italic;
    overflow-wrap: anywhere;
  }
</style>
