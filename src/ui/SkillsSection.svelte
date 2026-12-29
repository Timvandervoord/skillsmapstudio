<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Skill } from '../core/schema';
  import { addSkill, moveSkill } from '../core/skill-operations';
  import { createId } from '../core/skills-map';
  import type { Session } from '../state/session.svelte';
  import { describeRefusal } from './describe-refusal';
  import { describeSkillChange, type SkillChange } from './describe-skill-change';
  import { keepHistoryKeys } from './draft-keys';
  import { Feedback } from './feedback.svelte';
  import { focusAfterSkill } from './focus';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { sectionIcons } from './section-icons';
  import { ignoreHeldEnter } from './single-press';
  import SkillItem from './SkillItem.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().skillList);
  const skills = $derived(session.document.map?.skills ?? []);

  const feedback = untrack(() => new Feedback<SkillChange>(session));

  let newName = $state('');
  let nameField: HTMLInputElement;
  const nameId = 'new-skill';
  const refusalId = $props.id();
  const addRefusal = $derived.by(() => {
    const refusal = feedback.findRefusal(nameId);
    return refusal && describeRefusal(refusal, 'skill', getTexts());
  });

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newName;
    const id = createId();
    const result = session.document.change((current) => addSkill(current, { id, name }));
    if (result.ok) {
      newName = '';
      const count = skills.length;
      feedback.tell({ code: 'added', name, position: count - 1, count });
    } else {
      feedback.refuse(nameId, result.error);
    }
    nameField.focus();
    await tick();
    // The list became longer, or an explanation appeared below the field.
    nameField.scrollIntoView({ block: 'nearest' });
  }

  function handleKey(event: KeyboardEvent): void {
    ignoreHeldEnter(event);
    if (newName !== '') keepHistoryKeys(event);
  }

  async function move({ id, name }: Skill, position: number, button: HTMLElement): Promise<void> {
    const result = session.document.change((current) => moveSkill(current, id, position));
    if (!result.ok) {
      feedback.refuse(id, result.error);
      return;
    }
    feedback.tell({ code: 'moved', name, position, count: skills.length });
    // Moving an element in the page can take away its focus.
    await tick();
    button.focus();
  }

  async function remove({ id, name }: Skill, position: number): Promise<void> {
    feedback.clear();
    const result = await session.removal.removeSkill(id);
    if (result === 'busy') feedback.refuse(id, { code: 'busy' });
    if (result !== 'removed') return;
    feedback.tell({ code: 'removed', name, count: skills.length });
    // First the window with the question closes, and that also moves the focus.
    await focusAfterSkill(skills, position);
  }
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<p class="visually-hidden" role="status">
  {feedback.change ? describeSkillChange(feedback.change, texts) : ''}
</p>

{#if skills.length > 0}
  <ol>
    {#each skills as skill, position (skill.id)}
      <SkillItem
        {session}
        {skill}
        {position}
        count={skills.length}
        refusal={feedback.findRefusal(skill.id)}
        onstart={() => feedback.clear()}
        onmove={(newPosition, button) => void move(skill, newPosition, button)}
        onremove={() => void remove(skill, position)}
      />
    {/each}
  </ol>
{:else}
  <div class="empty">
    <Icon name={sectionIcons.skills} large />
    <p>{getTexts().sections.skills.empty}</p>
  </div>
{/if}

<form onsubmit={add}>
  <label for={nameId}>{texts.newName}</label>
  <div class="entry">
    <input
      bind:this={nameField}
      bind:value={newName}
      id={nameId}
      class="text-field"
      type="text"
      autocomplete="off"
      aria-invalid={addRefusal ? 'true' : undefined}
      aria-describedby={refusalId}
      oninput={() => feedback.clear()}
      onkeydown={handleKey}
    />
    <button
      class="button"
      type="submit"
      onclick={(event) => {
        // The second click of a double click would add a skill without a name.
        if (event.detail > 1) event.preventDefault();
      }}
    >
      <Icon name="plus-lg" />{texts.add}
    </button>
  </div>
  <Refusal id={refusalId} text={addRefusal} />
</form>

<style>
  /* The field to add the first one stays close */
  .empty {
    flex: none;
  }

  ol {
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
  }

  form {
    max-width: var(--text-width);
    margin-top: var(--space-6);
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
