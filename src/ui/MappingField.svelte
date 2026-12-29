<script lang="ts">
  import { tick } from 'svelte';
  import { updateMapping } from '../core/mapping-operations';
  import { hasVisibleText } from '../core/visible-text';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { getVisibleTitle } from './document-texts';
  import { getTexts } from './texts';

  type Field = 'title' | 'description';

  let { document, field }: { document: OpenDocument; field: Field } = $props();

  const texts = $derived(getTexts().mapping);
  const value = $derived(document.map?.[field] ?? '');
  const placeholder = $derived(field === 'title' ? texts.untitled : texts.description);

  /** The placeholder only shows in a field that is really empty. */
  const hasInvisibleTitle = $derived(field === 'title' && value !== '' && !hasVisibleText(value));

  /** Disappears with the next change of the document, whatever makes that change. */
  let refusal = $derived.by<{ reason: 'size' | Field; top: number } | undefined>(() => {
    void document.map;
    return undefined;
  });

  let area: HTMLElement;
  let sizer = $state<HTMLElement>();
  let note = $state<HTMLElement>();
  let selectionBefore: [number, number] = [0, 0];

  function rememberSelection({ currentTarget }: { currentTarget: HTMLTextAreaElement }): void {
    selectionBefore = [currentTarget.selectionStart, currentTarget.selectionEnd];
  }

  /** Finds the place below the line with the cursor, from the top of the field. */
  function findPlaceBelow(offset: number): number {
    if (!sizer) return 0;
    const text = sizer.firstChild;
    const { top } = area.getBoundingClientRect();
    // Not the length of the value: without a visible title, the heading has another text.
    if (!(text instanceof Text) || offset >= text.length) {
      return sizer.getBoundingClientRect().bottom - top;
    }
    const range = window.document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, offset + 1);
    return range.getBoundingClientRect().bottom - top;
  }

  /** Shows why at the cursor, because a long text can be higher than the screen. */
  async function explain(reason: 'size' | Field): Promise<void> {
    refusal = { reason, top: findPlaceBelow(selectionBefore[1]) };
    await tick();
    note?.scrollIntoView({ block: 'nearest' });
  }

  function change({ currentTarget }: { currentTarget: HTMLTextAreaElement }): void {
    const text = currentTarget.value;
    // The title is one line, but a pasted text can have more.
    const changes = { [field]: field === 'title' ? text.replaceAll('\n', ' ') : text };
    const result = document.change((map) => updateMapping(map, changes), field);
    if (currentTarget.value !== value) restoreValue(currentTarget, result.ok);
    if (!result.ok) void explain(result.error.code === 'document-too-large' ? 'size' : field);
  }

  function restoreValue(currentTarget: HTMLTextAreaElement, isAccepted: boolean): void {
    const selection: [number, number] = isAccepted
      ? [currentTarget.selectionStart, currentTarget.selectionEnd]
      : selectionBefore;
    currentTarget.value = value;
    currentTarget.setSelectionRange(...selection);
  }

  function leave(): void {
    document.endTyping(field);
    refusal = undefined;
  }

  function preventNewLine(event: KeyboardEvent): void {
    // Enter also accepts a suggestion while someone writes with an input method.
    if (field === 'title' && event.key === 'Enter' && !event.isComposing) event.preventDefault();
  }
</script>

<!-- The text below the field gives it its size. As a heading it is also there for screen readers. -->
<div bind:this={area} class={['field', field]}>
  {#if field === 'title'}
    <h1 bind:this={sizer} class={['size', { shown: hasInvisibleTitle }]}>
      {getVisibleTitle(value, texts)}
    </h1>
  {:else}
    <div bind:this={sizer} class="size" aria-hidden="true">{value || placeholder}</div>
  {/if}
  <textarea
    rows="1"
    {value}
    {placeholder}
    aria-label={field === 'title' ? texts.titleLabel : texts.descriptionLabel}
    onbeforeinput={rememberSelection}
    oninput={change}
    onkeydown={preventNewLine}
    onblur={leave}></textarea>
  <div role="alert">
    {#if refusal}
      <p bind:this={note} class="refusal" style:top="{refusal.top}px">
        {texts.refused[refusal.reason]}
      </p>
    {/if}
  </div>
</div>

<style>
  .field {
    position: relative;
    display: grid;
  }

  .title {
    font-size: var(--font-size-title);
    font-weight: var(--font-weight-semibold);
    line-height: 1.2;
  }

  .description {
    max-width: var(--text-width);
    margin-top: var(--space-1);
    color: var(--color-text-secondary);
  }

  .size,
  textarea {
    grid-area: 1 / 1;
    min-width: 0;
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  /* Transparency puts it on top of the field, so clicks have to go through it. */
  .size {
    opacity: 0;
    pointer-events: none;
  }

  .shown {
    opacity: 1;
  }

  /* An invisible character, which makes room for an empty last line */
  .size::after {
    content: '\200b';
  }

  textarea {
    display: block;
    width: calc(100% + 2 * var(--space-2));
    height: calc(100% + var(--padding-top) + var(--padding-bottom));
    /* Outside the layout, so that the text stands where it would stand without a field */
    margin: calc(-1 * var(--padding-top)) calc(-1 * var(--space-2)) calc(-1 * var(--padding-bottom));
    padding: var(--padding-top) var(--space-2) var(--padding-bottom);
    overflow: hidden;
    color: inherit;
    background-color: transparent;
    border: 0;
    border-radius: var(--radius-button);
    outline-offset: 0;
    resize: none;
  }

  textarea::placeholder {
    color: inherit;
    opacity: 1;
  }

  textarea:hover:not(:focus) {
    outline: 1px solid var(--color-field-border);
  }

  .title {
    --padding-top: 2px;
    --padding-bottom: 2px;
  }

  /* Nothing above the text, because the letters of the title come close */
  .description {
    --padding-top: 0px;
    --padding-bottom: 4px;
  }

  /* On top of what follows, so that nothing moves while someone types */
  .refusal {
    position: absolute;
    left: 0;
    z-index: 1;
    width: max-content;
    max-width: min(100%, var(--text-width));
    margin-top: var(--space-2);
    /* Keeps the line with the cursor in view too */
    scroll-margin-top: calc(1.5 * var(--font-size-title));
    padding: var(--space-2) var(--space-3);
    color: var(--color-error);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
    line-height: 1.5;
    background-color: var(--color-surface);
    border: 1px solid var(--color-error);
    border-radius: var(--radius-button);
    box-shadow: var(--shadow-panel);
  }

  /* The placeholder only invites to write something. An empty title keeps its replacement. */
  @media print {
    .description:has(:placeholder-shown) {
      display: none;
    }
  }

  /* Large enough for a finger, without covering the other field */
  @media (width < 48rem), (pointer: coarse) {
    .title {
      --padding-top: 9px;
    }

    .description {
      --padding-bottom: 20px;
    }
  }
</style>
