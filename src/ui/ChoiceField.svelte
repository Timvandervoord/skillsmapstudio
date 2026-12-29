<script lang="ts">
  import type { MessageChoice } from './describe-message';
  import { focusFirst } from './focus';
  import Refusal from './Refusal.svelte';

  let { choice }: { choice: MessageChoice } = $props();

  const id = $props.id();

  let chosen = $state('');
  let isMissing = $state(false);

  /** Goes on with the choice, or explains at the field that there is none. */
  export function confirm(): void {
    if (chosen !== '') return choice.confirm.run(chosen);
    isMissing = true;
    void focusFirst(id);
  }
</script>

<div>
  <label for={id}>{choice.label}</label>
  <select
    {id}
    class="text-field"
    bind:value={chosen}
    aria-required="true"
    aria-invalid={isMissing ? 'true' : undefined}
    aria-describedby="{id}-missing"
    onchange={() => (isMissing = false)}
  >
    {#each choice.options as { value, label } (value)}
      <option {value}>{label}</option>
    {/each}
  </select>
  <Refusal id="{id}-missing" text={isMissing ? choice.missing : undefined} />
  <p role="status">{choice.describe(chosen) ?? ''}</p>
</div>

<style>
  div {
    margin-top: var(--space-4);
  }

  label {
    display: block;
    margin-bottom: var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  p:not(:empty) {
    margin-top: var(--space-3);
  }
</style>
