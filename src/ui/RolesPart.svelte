<script lang="ts">
  import { untrack } from 'svelte';
  import { addRole } from '../core/role-operations';
  import type { Role } from '../core/schema';
  import { createId } from '../core/skills-map';
  import type { ChangeResult } from '../state/open-document.svelte';
  import type { Session } from '../state/session.svelte';
  import AddField from './AddField.svelte';
  import { describeRoleChange, type RoleChange } from './describe-role-change';
  import { Feedback } from './feedback.svelte';
  import { focusAfterRole } from './focus';
  import Icon from './Icon.svelte';
  import RoleItem from './RoleItem.svelte';
  import { getTexts } from './texts';

  let { session, roles }: { session: Session; roles: readonly Role[] } = $props();

  const texts = $derived(getTexts().roleList);
  const feedback = untrack(() => new Feedback<RoleChange>(session));

  // Only at the start. Otherwise it would close as soon as there is a role.
  let isOpen = $state(untrack(() => roles.length === 0));

  const id = $props.id();

  function add(name: string): ChangeResult {
    const result = session.document.change((map) => addRole(map, { id: createId(), name }));
    if (result.ok) feedback.tell({ code: 'added', name, count: roles.length });
    return result;
  }

  async function remove({ id: roleId, name }: Role, position: number): Promise<void> {
    feedback.clear();
    const result = await session.roleRemoval.removeRole(roleId);
    if (result === 'changed') {
      feedback.tell({ code: 'removed', name, count: roles.length });
      // First the window with the question closes, and that also moves the focus.
      await focusAfterRole(roles, position);
    } else if (result !== 'kept') {
      feedback.refuse(roleId, result === 'busy' ? { code: 'busy' } : result.error);
    }
  }
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<p class="visually-hidden" role="status">
  {feedback.change ? describeRoleChange(feedback.change, texts) : ''}
</p>

<h3>
  <button
    id="roles-toggle"
    class="control"
    type="button"
    aria-expanded={isOpen}
    aria-controls="{id}-content"
    onclick={() => (isOpen = !isOpen)}
  >
    <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
    {texts.heading} ({roles.length})
  </button>
</h3>
<div id="{id}-content" class="content">
  {#if isOpen}
    <!-- Before the list, like that of the levels -->
    <div class="new">
      <AddField id="new-role" item="role" {texts} {feedback} {add} />
    </div>
    {#if roles.length > 0}
      <ol>
        {#each roles as role, position (role.id)}
          <RoleItem
            document={session.document}
            {role}
            refusal={feedback.findRefusal(role.id)}
            onremove={() => void remove(role, position)}
          />
        {/each}
      </ol>
    {/if}
  {/if}
</div>

<style>
  h3 {
    margin: var(--space-3) 0 0;
    font-size: var(--font-size-normal);
  }

  .control {
    padding-inline-start: 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-semibold);
    --icon-size: var(--icon-size-small);
  }

  /* Its width decides how the fields stand, because the panel can take a part of the window */
  .content {
    /* Where a field starts below its label */
    --field-top: calc(1.5 * var(--font-size-small) + var(--space-1));
    container-type: inline-size;
  }

  .content :global(label) {
    display: block;
    margin-bottom: var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  .new {
    margin-top: var(--space-2);
  }

  ol {
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
  }
</style>
