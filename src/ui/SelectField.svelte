<script lang="ts">
  import type { ChangeResult } from '../state/open-document.svelte';
  import type { Option } from './describe-level';
  import { describeRefusal, type RefusedItem } from './describe-refusal';
  import type { Feedback } from './feedback.svelte';
  import Icon from './Icon.svelte';
  import Refusal from './Refusal.svelte';
  import { getTexts } from './texts';

  interface Props {
    id: string;
    label: string;
    value: string;
    options: readonly Option[];
    item: RefusedItem;
    feedback: Feedback<unknown>;
    /** What is wrong with the current value. */
    warning?: string | undefined;
    change: (value: string) => ChangeResult;
  }

  let { id, label, value, options, item, feedback, warning, change }: Props = $props();

  const refusal = $derived(feedback.findRefusal(id));

  function handleChange({ currentTarget }: { currentTarget: HTMLSelectElement }): void {
    const result = change(currentTarget.value);
    if (result.ok) return;
    currentTarget.value = value;
    feedback.refuse(id, result.error);
  }
</script>

<div>
  <label for={id}>{label}</label>
  <select
    {id}
    class="text-field"
    {value}
    aria-describedby="{id}-warning {id}-refusal"
    onchange={handleChange}
  >
    {#each options as option (option.value)}
      <option value={option.value} disabled={option.disabled}>{option.label}</option>
    {/each}
  </select>
  <Refusal
    id="{id}-refusal"
    text={refusal && describeRefusal(refusal, item, getTexts())}
    floating="start"
  />
  <p id="{id}-warning" class="warning">
    {#if warning}
      <Icon name="exclamation-triangle" />{warning}
    {/if}
  </p>
</div>

<style>
  div {
    position: relative;
    min-width: 0;
  }

  .warning {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-1);
    color: var(--color-error);
    font-weight: var(--font-weight-medium);
  }

  .warning:empty {
    display: none;
  }
</style>
