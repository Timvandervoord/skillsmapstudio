<script lang="ts">
  import { tick } from 'svelte';
  import { addLevel } from '../core/level-operations';
  import type { Level } from '../core/schema';
  import { createId } from '../core/skills-map';
  import { findNewPlace, hasRatings } from '../state/level-list';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { explainNewPlace, type LevelChange, listPlaceOptions } from './describe-level-change';
  import { describeRefusal } from './describe-refusal';
  import { keepHistoryKeys } from './draft-keys';
  import type { Feedback } from './feedback.svelte';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    levels: readonly Level[];
    feedback: Feedback<LevelChange>;
  }

  let { document, levels, feedback }: Props = $props();

  const texts = $derived(getTexts().levelList);
  const nameId = 'new-level';
  const id = $props.id();

  let newName = $state('');
  /** The level that the new one comes below, or empty for the top. */
  let aboveId = $state('');
  const place = $derived(findNewPlace(levels, aboveId));
  const explanation = $derived(
    explainNewPlace(
      place,
      { count: levels.length, hasRatings: document.map !== undefined && hasRatings(document.map) },
      texts,
    ),
  );
  const refusal = $derived.by(() => {
    const reason = feedback.findRefusal(nameId);
    return reason && describeRefusal(reason, 'level', getTexts());
  });

  let nameField: HTMLInputElement;

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newName;
    const { rank } = place;
    const result = document.change((map) => addLevel(map, { id: createId(), name }, rank));
    if (result.ok) {
      newName = '';
      aboveId = '';
      feedback.tell({ code: 'added', name, rank, count: levels.length });
    } else {
      feedback.refuse(nameId, result.error);
    }
    nameField.focus();
    await tick();
    nameField.scrollIntoView({ block: 'nearest' });
  }

  function handleKey(event: KeyboardEvent): void {
    ignoreHeldEnter(event);
    if (newName !== '') keepHistoryKeys(event);
  }
</script>

<form onsubmit={add}>
  <div>
    <label for={nameId}>{texts.newName}</label>
    <input
      bind:this={nameField}
      bind:value={newName}
      id={nameId}
      class="text-field"
      type="text"
      autocomplete="off"
      aria-invalid={refusal ? 'true' : undefined}
      aria-describedby="{id}-refusal"
      oninput={() => feedback.clear()}
      onkeydown={handleKey}
    />
    <Refusal id="{id}-refusal" text={refusal} />
  </div>
  <div>
    <label for="{id}-place">{texts.place}</label>
    <select
      id="{id}-place"
      class="text-field"
      value={place.above?.level.id ?? ''}
      aria-describedby="{id}-explanation"
      onchange={({ currentTarget }) => (aboveId = currentTarget.value)}
    >
      {#each listPlaceOptions(levels, texts) as { value, label } (value)}
        <option {value}>{label}</option>
      {/each}
    </select>
  </div>
  <p id="{id}-explanation" role="status">{explanation ?? ''}</p>
  <button
    class="button"
    type="submit"
    onclick={(event) => {
      // The second click of a double click would add a level without a name.
      if (event.detail > 1) event.preventDefault();
    }}
  >
    <Icon name="plus-lg" />{texts.add}
  </button>
</form>

<style>
  form {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2) var(--space-3);
    align-items: start;
    justify-items: start;
  }

  div {
    width: 100%;
    min-width: 0;
  }

  p {
    max-width: var(--text-width);
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
  }

  /* Takes no room, but not `display: none`: screen readers would not announce what comes in it */
  p:empty {
    position: absolute;
  }

  @container (width >= 38rem) {
    form {
      grid-template-columns: repeat(2, minmax(0, var(--text-width-short))) auto;
      justify-content: start;
    }

    p {
      grid-row: 2;
      grid-column: 1 / -1;
    }

    .button {
      margin-top: var(--field-top);
    }
  }
</style>
