<script lang="ts">
  import type { GapSide } from '../core/gap-analysis';
  import type { RatingSide } from '../core/role-operations';
  import type { Id } from '../core/schema';
  import { listSides } from '../state/rating-view';
  import { getTexts } from './texts';

  interface Props {
    /** What the role and the kind of rating are for, such as one side of a comparison. */
    label: string;
    side: GapSide;
    /** Every role that can be chosen, with a name that no other role has. */
    roleNames: ReadonlyMap<Id, string>;
    onrole: (roleId: Id) => void;
    onkind: (kind: RatingSide) => void;
  }

  let { label, side, roleNames, onrole, onkind }: Props = $props();

  const texts = $derived(getTexts().roleSide);
  const kindNames = $derived(getTexts().matrix.sides);
  const kinds = listSides('both');
  const id = $props.id();

  function chooseKind(value: string): void {
    const kind = kinds.find((candidate) => candidate === value);
    if (kind) onkind(kind);
  }
</script>

<fieldset>
  <legend>{label}</legend>
  <label for="{id}-role">{texts.role}</label>
  <select
    id="{id}-role"
    class="text-field"
    value={side.roleId}
    onchange={({ currentTarget }) => onrole(currentTarget.value)}
  >
    {#each roleNames as [roleId, name] (roleId)}
      <option value={roleId}>{name}</option>
    {/each}
  </select>
  <label for="{id}-kind">{texts.kind}</label>
  <select
    id="{id}-kind"
    class="text-field"
    value={side.side}
    onchange={({ currentTarget }) => chooseKind(currentTarget.value)}
  >
    {#each kinds as kind (kind)}
      <option value={kind}>{kindNames[kind]}</option>
    {/each}
  </select>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0;
    font-weight: var(--font-weight-semibold);
  }

  label {
    display: block;
    margin-block: var(--space-2) var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  select {
    text-overflow: ellipsis;
  }
</style>
