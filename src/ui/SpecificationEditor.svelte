<script lang="ts">
  import type { SvelteSet } from 'svelte/reactivity';
  import type { Id, LearningOutcome, Skill, SkillsMap } from '../core/schema';
  import { addOutcome, updateSkill } from '../core/skill-operations';
  import { createId } from '../core/skills-map';
  import type { Session } from '../state/session.svelte';
  import { findAfterRemoval } from '../state/skill-list';
  import { describeRefusal } from './describe-refusal';
  import type { Feedback, SpecificationChange } from './feedback.svelte';
  import { focusFirst } from './focus';
  import Icon from './Icon.svelte';
  import OutcomeEditor from './OutcomeEditor.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import TextField from './TextField.svelte';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    map: SkillsMap;
    skill: Skill;
    unfolded: SvelteSet<Id>;
    feedback: Feedback<SpecificationChange>;
  }

  let { session, map, skill, unfolded, feedback }: Props = $props();

  const texts = $derived(getTexts().specification);
  const addButtonId = 'add-outcome';
  const addRefusal = $derived(feedback.findRefusal(addButtonId));

  function add(): void {
    const { id: skillId } = skill;
    const id = createId();
    const result = session.document.change((current) => addOutcome(current, skillId, { id }));
    if (!result.ok) return feedback.refuse(addButtonId, result.error);
    unfolded.add(id);
    feedback.tell({ code: 'outcomeAdded', count: skill.outcomes.length });
    void focusFirst(`title-${id}`);
  }

  async function remove({ id }: LearningOutcome, position: number): Promise<void> {
    feedback.clear();
    const result = await session.removal.removeOutcome(id);
    if (result === 'busy') feedback.refuse(id, { code: 'busy' });
    if (result !== 'removed') return;
    feedback.tell({ code: 'outcomeRemoved', count: skill.outcomes.length });
    const next = findAfterRemoval(skill.outcomes, position);
    // First the window with the question closes, and that also moves the focus.
    await focusFirst(next ? `outcome-${next.id}` : addButtonId);
  }
</script>

<div class="fields">
  <TextField
    document={session.document}
    id="name-{skill.id}"
    label={texts.name}
    value={skill.name}
    item="skill"
    change={(current, name) => updateSkill(current, skill.id, { name })}
  />
  <TextField
    document={session.document}
    id="description-{skill.id}"
    label={texts.description}
    value={skill.description}
    item="skill"
    lines="several"
    change={(current, description) => updateSkill(current, skill.id, { description })}
  />
</div>
<h3>{texts.outcomes}</h3>
<ul>
  {#each skill.outcomes as outcome, position (outcome.id)}
    <OutcomeEditor
      document={session.document}
      {map}
      {outcome}
      {unfolded}
      {feedback}
      onremove={() => void remove(outcome, position)}
    />
  {/each}
</ul>
<button
  id={addButtonId}
  class="button"
  type="button"
  aria-describedby="{addButtonId}-refusal"
  onkeydown={ignoreHeldEnter}
  onclick={onFirstClick(add)}
>
  <Icon name="plus-lg" />{texts.addOutcome}
</button>
<Refusal
  id="{addButtonId}-refusal"
  text={addRefusal && describeRefusal(addRefusal, 'outcome', getTexts())}
/>

<style>
  .fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
</style>
