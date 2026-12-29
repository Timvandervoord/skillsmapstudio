<script lang="ts">
  import { tick } from 'svelte';
  import type { Id, Skill } from '../core/schema';
  import { addSkill, moveSkill } from '../core/skill-operations';
  import { createId } from '../core/skills-map';
  import type { Session } from '../state/session.svelte';
  import { findSkillAfterRemoval } from '../state/skill-list';
  import { describeRefusal, type Refusal as RefusalReason } from './describe-refusal';
  import { describeSkillChange, type SkillChange } from './describe-skill-change';
  import { keepHistoryKeys } from './draft-keys';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { sectionIcons } from './section-icons';
  import { ignoreHeldEnter } from './single-press';
  import SkillItem from './SkillItem.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().skillList);
  const map = $derived(session.document.map);
  const skills = $derived(map?.skills ?? []);

  /** What just happened here. Disappears with the next change of the document, whatever makes it. */
  let latest = $derived.by<{
    change?: SkillChange;
    refusal?: { skillId?: Id; reason: RefusalReason };
  }>(() => {
    void map;
    return {};
  });

  /** The skill that could not be removed. Disappears when the other action is done. */
  let waitingSkillId = $derived.by<Id | undefined>(() => {
    void map;
    void session.conversation.isBusy;
    return undefined;
  });

  function findRefusal(skillId: Id): RefusalReason | undefined {
    if (waitingSkillId === skillId) return { code: 'busy' };
    return latest.refusal?.skillId === skillId ? latest.refusal.reason : undefined;
  }

  function clear(): void {
    latest = {};
    waitingSkillId = undefined;
  }

  let newName = $state('');
  let nameField: HTMLInputElement;
  const nameId = $props.id();
  const refusalId = `${nameId}-refusal`;

  const addRefusal = $derived.by(() => {
    const { refusal } = latest;
    if (!refusal || refusal.skillId !== undefined) return undefined;
    return describeRefusal(refusal.reason, 'skill', getTexts());
  });

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newName;
    const id = createId();
    const result = session.document.change((current) => addSkill(current, { id, name }));
    if (result.ok) {
      newName = '';
      const count = skills.length;
      latest = { change: { code: 'added', name, position: count - 1, count } };
    } else {
      latest = { refusal: { reason: result.error } };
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
      latest = { refusal: { skillId: id, reason: result.error } };
      return;
    }
    latest = { change: { code: 'moved', name, position, count: skills.length } };
    // Moving an element in the page can take away its focus.
    await tick();
    button.focus();
  }

  async function remove({ id, name }: Skill, position: number): Promise<void> {
    clear();
    const result = await session.removal.removeSkill(id);
    if (result === 'busy' && session.conversation.isBusy) waitingSkillId = id;
    if (result !== 'removed') return;
    latest = { change: { code: 'removed', name, count: skills.length } };
    const next = findSkillAfterRemoval(skills, position);
    // First the window with the question closes, and that also moves the focus.
    await tick();
    const target = next ? document.getElementById(`skill-${next.id}`) : nameField;
    target?.focus();
  }
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<p class="visually-hidden" role="status">
  {latest.change ? describeSkillChange(latest.change, texts) : ''}
</p>

{#if skills.length > 0}
  <ol>
    {#each skills as skill, position (skill.id)}
      <SkillItem
        {session}
        {skill}
        {position}
        count={skills.length}
        refusal={findRefusal(skill.id)}
        onstart={clear}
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
      oninput={() => (latest = {})}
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
