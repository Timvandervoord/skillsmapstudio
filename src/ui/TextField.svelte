<script lang="ts">
  import { untrack } from 'svelte';
  import type { OperationResult } from '../core/operation';
  import type { SkillsMap } from '../core/schema';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { describeRefusedText, type RefusedItem } from './describe-refusal';
  import Refusal from './Refusal.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    /** Also the name of the field in the document, so every field needs its own. */
    id: string;
    label: string;
    /** The text in the document. */
    value: string;
    /** What the text belongs to. */
    item: RefusedItem;
    /**
     * - `one`: no line ends, although a long text wraps.
     * - `growing`: starts with the height of one line.
     * - `several`: always has room for more.
     */
    lines?: 'one' | 'growing' | 'several';
    change: (map: SkillsMap, text: string) => OperationResult;
  }

  let { document, id, label, value, item, lines = 'one', change }: Props = $props();

  const refused = $derived(document.findRefusedText(id));

  function handleInput({ currentTarget }: { currentTarget: HTMLTextAreaElement }): void {
    // A pasted text can have more lines.
    const text = lines === 'one' ? currentTarget.value.replaceAll('\n', ' ') : currentTarget.value;
    if (text !== currentTarget.value) {
      const { selectionStart, selectionEnd } = currentTarget;
      currentTarget.value = text;
      currentTarget.setSelectionRange(selectionStart, selectionEnd);
    }
    document.changeText((map) => change(map, text), id, text);
  }

  function preventNewLine(event: KeyboardEvent): void {
    // Enter also accepts a suggestion while someone writes with an input method.
    if (lines === 'one' && event.key === 'Enter' && !event.isComposing) event.preventDefault();
  }

  function leave({ currentTarget }: { currentTarget: HTMLTextAreaElement }): void {
    // Not when the user only looks at another window. The field can be disappearing here, and then the
    // skill that the name of the field comes from is gone already.
    if (window.document.activeElement !== currentTarget) document.endTyping(currentTarget.id);
  }

  /** Not every way to close the panel takes the focus away first. */
  function endWhenGone(): () => void {
    // Following these would end the typing after every letter, because the row is another one then.
    const [opened, field] = untrack(() => [document, id] as const);
    return () => opened.endTyping(field);
  }
</script>

<div>
  <label for={id}>{label}</label>
  <!-- Never an input, because that would leave out the line ends of a text from a file. -->
  <textarea
    {id}
    class={['text-field', lines]}
    rows={lines === 'several' ? 3 : 1}
    value={refused?.text ?? value}
    aria-invalid={refused ? 'true' : undefined}
    aria-describedby="{id}-refusal"
    oninput={handleInput}
    onkeydown={preventNewLine}
    onblur={leave}
    {@attach endWhenGone}></textarea>
  <Refusal
    id="{id}-refusal"
    text={refused && describeRefusedText(refused, item, getTexts())}
    floating="start"
  />
</div>

<style>
  div {
    position: relative;
    min-width: 0;
  }

  textarea {
    display: block;
    /* Grows along with the text, in browsers that can do that */
    field-sizing: content;
    /* One line stands in the middle, also where a finger needs a higher field */
    padding-block: calc(
      max(var(--space-1) + 1px, (var(--control-size) - 1lh) / 2) - var(--border-width)
    );
    resize: none;
  }

  .several {
    min-height: calc(3lh + var(--space-4));
    resize: vertical;
  }

  @supports not (field-sizing: content) {
    .growing {
      min-height: calc(3lh + var(--space-4));
      resize: vertical;
    }
  }
</style>
