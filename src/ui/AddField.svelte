<script lang="ts">
  import { tick } from 'svelte';
  import type { ChangeResult } from '../state/open-document.svelte';
  import { describeRefusal, type RefusedItem } from './describe-refusal';
  import { keepHistoryKeys } from './draft-keys';
  import type { Feedback } from './feedback.svelte';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    id: string;
    item: RefusedItem;
    texts: { newName: string; add: string };
    feedback: Feedback<unknown>;
    /** Adds an item with this name to the document. */
    add: (name: string) => ChangeResult;
  }

  /** The focus stays in the field, so that the user can add more items in a row. */
  let { id, item, texts, feedback, add }: Props = $props();

  let newName = $state('');
  let nameField: HTMLInputElement;
  const refusal = $derived(feedback.findRefusal(id));

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = add(newName);
    if (result.ok) newName = '';
    else feedback.refuse(id, result.error);
    nameField.focus();
    await tick();
    // The list became longer, or an explanation appeared below the field.
    nameField.scrollIntoView({ block: 'nearest' });
  }

  function handleKey(event: KeyboardEvent): void {
    ignoreHeldEnter(event);
    if (newName !== '') keepHistoryKeys(event);
  }
</script>

<form onsubmit={submit}>
  <label for={id}>{texts.newName}</label>
  <div class="entry">
    <input
      bind:this={nameField}
      bind:value={newName}
      {id}
      class="text-field"
      type="text"
      autocomplete="off"
      aria-invalid={refusal ? 'true' : undefined}
      aria-describedby="{id}-refusal"
      oninput={() => feedback.clear()}
      onkeydown={handleKey}
    />
    <button
      class="button"
      type="submit"
      onclick={(event) => {
        // The second click of a double click would add an item without a name.
        if (event.detail > 1) event.preventDefault();
      }}
    >
      <Icon name="plus-lg" />{texts.add}
    </button>
  </div>
  <Refusal id="{id}-refusal" text={refusal && describeRefusal(refusal, item, getTexts())} />
</form>

<style>
  form {
    max-width: var(--text-width);
  }

  label {
    display: block;
    margin-bottom: var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  .entry {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .entry > input {
    flex: 1 1 10rem;
    width: auto;
  }
</style>
