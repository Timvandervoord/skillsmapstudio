<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Skill } from '../core/schema';
  import { addSkill, moveSkill } from '../core/skill-operations';
  import { createId } from '../core/skills-map';
  import type { ChangeResult } from '../state/open-document.svelte';
  import type { Session } from '../state/session.svelte';
  import AddField from './AddField.svelte';
  import { describeSkillChange, type SkillChange } from './describe-skill-change';
  import { Feedback } from './feedback.svelte';
  import { focusAfterSkill } from './focus';
  import Icon from './Icon.svelte';
  import { sectionIcons } from './section-icons';
  import SkillItem from './SkillItem.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().skillList);
  const skills = $derived(session.document.map?.skills ?? []);

  const feedback = untrack(() => new Feedback<SkillChange>(session));

  function add(name: string): ChangeResult {
    const result = session.document.change((map) => addSkill(map, { id: createId(), name }));
    if (result.ok) {
      const count = skills.length;
      feedback.tell({ code: 'added', name, position: count - 1, count });
    }
    return result;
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

<div class="new">
  <AddField id="new-skill" item="skill" {texts} {feedback} {add} />
</div>

<style>
  /* The field to add the first one stays close */
  .empty {
    flex: none;
  }

  /* Its width decides where the descriptions stand, because the panel can take a part of the window */
  ol {
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
    container-type: inline-size;
  }

  /* A container cannot continue on the next page */
  @media print {
    ol {
      container-type: normal;
    }
  }

  .new {
    margin-top: var(--space-6);
  }
</style>
