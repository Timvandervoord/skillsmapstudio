<script lang="ts">
  import { type RoleFields, updateRole } from '../core/role-operations';
  import type { Role } from '../core/schema';
  import type { OpenDocument } from '../state/open-document.svelte';
  import { describeRefusal, type Refusal as RefusalReason } from './describe-refusal';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import TextField from './TextField.svelte';
  import { getTexts } from './texts';

  interface Props {
    document: OpenDocument;
    role: Role;
    /** Why removing this role did not work. */
    refusal: RefusalReason | undefined;
    onremove: () => void;
  }

  let { document, role, refusal, onremove }: Props = $props();

  const texts = $derived(getTexts().roleList);
  const refusalId = $props.id();
</script>

{#snippet textField(field: keyof RoleFields)}
  <TextField
    {document}
    id="role-{field}-{role.id}"
    label={texts[field]}
    value={role[field]}
    item="role"
    lines={field === 'name' ? 'one' : 'growing'}
    change={(map, text) => updateRole(map, role.id, { [field]: text })}
  />
{/snippet}

<li data-role={role.id}>
  <div class="role" role="group" aria-label={role.name}>
    <div class="fields">
      {@render textField('name')}
      {@render textField('description')}
    </div>
    <button
      class="control"
      type="button"
      title={texts.remove}
      aria-label="{texts.remove}: {role.name}"
      aria-describedby={refusalId}
      onkeydown={ignoreHeldEnter}
      onclick={onFirstClick(onremove)}
    >
      <Icon name="trash" />
    </button>
    <Refusal
      id={refusalId}
      text={refusal && describeRefusal(refusal, 'role', getTexts())}
      floating="end"
    />
  </div>
</li>

<style>
  .role {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2);
    align-items: start;
    padding-block: var(--space-3);
    border-top: 1px solid var(--color-divider);
  }

  .fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2) var(--space-3);
  }

  /* Next to the first field, below its label */
  .control {
    margin-top: var(--field-top);
  }

  @container (width >= 38rem) {
    .fields {
      grid-template-columns: 2fr 3fr;
    }
  }
</style>
