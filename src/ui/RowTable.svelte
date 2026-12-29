<script lang="ts">
  import { formatRow } from '../core/format-row';
  import type { OutcomeRow } from '../core/schema';
  import { hasVisibleText } from '../core/visible-text';
  import { findFilledColumns } from '../state/outcome-rows';
  import { measureLongestWord } from './longest-word';
  import { getTexts } from './texts';

  let { rows }: { rows: readonly OutcomeRow[] } = $props();

  const texts = $derived(getTexts().specification);
  const columns = $derived(findFilledColumns(rows));

  /** About half a page. On paper, a row that is longer may break, or it could leave a page empty. */
  const longSentence = 500;
</script>

<table style:--column-count={columns.length}>
  <caption class="visually-hidden">{texts.rows}</caption>
  <thead>
    <tr>
      <th scope="col">{texts.type}</th>
      {#each columns as column (column)}
        <th scope="col">{texts.columns[column]}</th>
      {/each}
    </tr>
  </thead>
  {#each rows as row (row.id)}
    {@render body(row)}
  {/each}
</table>

{#snippet body(row: OutcomeRow)}
  <tbody class={{ long: formatRow(row).length > longSentence }}>
    <tr>
      <td rowspan="2" class="type">
        <span aria-hidden="true" title={texts.types[row.type].name}>
          {texts.types[row.type].letter}
        </span>
        <span class="visually-hidden">{texts.types[row.type].name}</span>
      </td>
      {#each columns as column (column)}
        <td
          class={{ blank: !hasVisibleText(row[column]) }}
          style:--word-length={measureLongestWord(row[column])}
        >
          <!-- Only for a narrow panel, where the headers cannot stand above the texts -->
          <span class="label" aria-hidden="true">{texts.columns[column]}</span>
          {row[column]}
        </td>
      {/each}
    </tr>
    <tr>
      <td colspan={Math.max(columns.length, 1)} class="sentence">
        {hasVisibleText(formatRow(row)) ? formatRow(row) : texts.noSentence}
      </td>
    </tr>
  </tbody>
{/snippet}

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--font-size-small);
  }

  th,
  td {
    padding: var(--space-1) var(--space-2) var(--space-1) 0;
    text-align: start;
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  th {
    color: var(--color-text-secondary);
    font-weight: var(--font-weight-medium);
    /* A long word in a header may not take the room of the texts */
    overflow-wrap: break-word;
  }

  tbody {
    border-top: 1px solid var(--color-divider);
  }

  /* Room for whole words. Only a word that is too long for an equal share of the width can break, so
     that the table always fits. The rem is for the type and the space around the table.
     On paper there is no container to measure, so there the report gives the width. */
  td {
    min-width: min(
      var(--word-length, 0) * 1.1ch + var(--space-2),
      (var(--row-table-width, 100cqi) - 5rem) / max(var(--column-count), 1)
    );
  }

  .type {
    font-weight: var(--font-weight-semibold);
  }

  .sentence {
    color: var(--color-text-secondary);
    font-style: italic;
  }

  .label {
    display: none;
  }

  /* The headers come back on every page. What belongs to one row stays together. */
  @media print {
    thead {
      display: table-header-group;
      break-inside: avoid;
    }

    tbody {
      break-inside: avoid;
    }

    .long,
    .long tr {
      break-inside: auto;
    }
  }

  @container (width < 36rem) {
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    table,
    tbody,
    tr,
    td {
      display: block;
      min-width: 0;
    }

    tbody {
      position: relative;
      padding-block: var(--space-2);
      padding-inline-start: var(--space-8);
    }

    .type {
      position: absolute;
      inset-inline-start: 0;
    }

    .blank {
      display: none;
    }

    .label {
      display: block;
      color: var(--color-text-secondary);
      font-weight: var(--font-weight-medium);
    }
  }
</style>
