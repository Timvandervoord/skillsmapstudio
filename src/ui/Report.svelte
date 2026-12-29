<!--
  What every report has. A report is only for paper: it does not depend on what is folded or open on
  the screen, and nothing in it can be used.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { formatDate } from './describe-report';
  import { getTexts, languageSetting } from './texts';

  interface Props {
    title: string;
    name: string;
    /** What the report is about, before the date. */
    facts: readonly { label: string; value: string }[];
    children: Snippet;
  }

  let { title, name, facts, children }: Props = $props();

  const date = $derived({
    label: getTexts().reports.date,
    value: formatDate(new Date(), languageSetting.current),
  });
</script>

<article>
  <h1>{title}</h1>
  <h2>{name}</h2>
  {#each [...facts, date] as { label, value } (label)}
    <p class="fact">{label}: {value}</p>
  {/each}
  {@render children()}
</article>

<style>
  article {
    display: none;
  }

  @page report {
    size: A4 portrait;
  }

  /* Blocks below each other only, because the browser breaks those best over pages */
  @media print {
    article {
      --font-size-normal: 11pt;
      --font-size-small: 9.5pt;
      /* What an A4 leaves next to its margins and the line beside a learning outcome */
      --row-table-width: 176mm;
      display: block;
      font-size: var(--font-size-normal);
      line-height: 1.4;
      overflow-wrap: anywhere;
      page: report;
    }
  }

  h1 {
    font-size: 20pt;
    font-weight: var(--font-weight-semibold);
    line-height: 1.2;
  }

  h2 {
    margin-bottom: var(--space-3);
    font-size: 14pt;
    font-weight: var(--font-weight-semibold);
  }

  article :global(:is(h1, h2, h3, h4)) {
    break-inside: avoid;
    break-after: avoid;
  }

  article :global(h3) {
    margin: var(--space-6) 0 var(--space-2);
    font-size: 13pt;
    font-weight: var(--font-weight-semibold);
  }
</style>
