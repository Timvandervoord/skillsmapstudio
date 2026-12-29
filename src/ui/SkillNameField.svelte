<script lang="ts">
  import type { Skill } from '../core/schema';
  import { updateSkill } from '../core/skill-operations';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { describeRefusal } from './describe-refusal';
  import Refusal from './Refusal.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    skill: Skill;
    /** The user is done, and the focus has to go somewhere else. */
    onfinish: () => void;
    /** The focus went somewhere else. */
    onleave: () => void;
  }

  let { document, skill, onfinish, onleave }: Props = $props();

  const field = $derived(`name ${skill.id}`);
  const refused = $derived(document.findRefusedText(field));

  const refusalId = $props.id();
  const refusal = $derived.by(() => {
    if (!refused) return undefined;
    const texts = getTexts();
    const { oldNameReturns, nameReturns } = texts.skillList;
    const result = refused.error.code === 'blank-name' ? oldNameReturns : nameReturns;
    return `${describeRefusal(refused.error, 'skill', texts)} ${result}`;
  });

  function change({ currentTarget }: { currentTarget: HTMLInputElement }): void {
    const text = currentTarget.value;
    const { id } = skill;
    document.changeText((map) => updateSkill(map, id, { name: text }), field, text);
  }

  function handleKey(event: KeyboardEvent): void {
    // These keys also accept or cancel a suggestion while someone writes with an input method.
    if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
    // Otherwise Enter also presses the button that gets the focus.
    event.preventDefault();
    if (!event.repeat) onfinish();
  }

  function leave({ currentTarget }: { currentTarget: HTMLInputElement }): void {
    // The user only looks at another window.
    if (window.document.activeElement === currentTarget) return;
    document.endTyping();
    onleave();
  }

  function start(input: HTMLInputElement): () => void {
    input.focus();
    input.select();
    // Not every way to leave this part of the app takes the focus away first.
    const opened = document;
    return () => opened.endTyping();
  }
</script>

<div class="field">
  <input
    class="text-field"
    type="text"
    autocomplete="off"
    value={refused?.text ?? skill.name}
    aria-label={getTexts().skillList.nameLabel}
    aria-invalid={refused ? 'true' : undefined}
    aria-describedby={refusalId}
    oninput={change}
    onkeydown={handleKey}
    onblur={leave}
    {@attach start}
  />
</div>
<Refusal id={refusalId} text={refusal} floating="start" />

<style>
  .field {
    display: flex;
  }
</style>
