<script lang="ts">
  import Icon from './Icon.svelte';
  import Logo from './Logo.svelte';
  import { getTexts } from './texts';

  interface Props {
    /** Whether the app cannot work at this address, so that there is nothing to choose */
    needsSecureContext: boolean;
    /** Whether the browser keeps the work */
    hasAutosave: boolean;
    oncreate: () => void;
    onopen: () => void;
    onexample: () => void;
  }

  let { needsSecureContext, hasAutosave, oncreate, onopen, onexample }: Props = $props();

  const texts = $derived(getTexts().start);
</script>

<main>
  <div class="heading">
    <Logo />
    <h1>SkillsMap<wbr />Studio</h1>
  </div>
  <p>{texts.intro}</p>
  {#if needsSecureContext}
    <div class="problem">
      <h2><Icon name="exclamation-triangle" />{texts.insecure.heading}</h2>
      <p>{texts.insecure.explanation}</p>
    </div>
  {:else}
    <div class="buttons">
      <button class="button primary" type="button" onclick={oncreate}>
        <Icon name="file-earmark-plus" />{texts.newMapping}
      </button>
      <button class="button" type="button" onclick={onopen}>
        <Icon name="folder2-open" />{texts.openFile}
      </button>
      <button class="button" type="button" onclick={onexample}>
        <Icon name="easel" />{texts.example}
      </button>
    </div>
    <div class="advice">
      <p>{hasAutosave ? texts.storage : texts.storageWithoutAutosave}</p>
      <p>{texts.roles}</p>
    </div>
  {/if}
</main>

<style>
  main {
    align-self: center;
    justify-self: center;
    width: min(var(--start-width), 100% - 2 * var(--page-margin-inline));
    margin-block: var(--page-margin-block);
    padding: var(--sheet-padding);
    background-color: var(--color-surface);
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-start);
    box-shadow: var(--shadow-panel);
  }

  .heading {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: center;
    margin-bottom: var(--space-3);
    --logo-size: var(--icon-size-large);
  }

  h1 {
    min-width: 0;
    font-size: var(--font-size-start);
    font-weight: var(--font-weight-semibold);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .problem {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-6);
  }

  h2 {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
  }

  h2 > :global(svg) {
    color: var(--color-error);
  }

  .buttons {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-6);
  }

  .advice {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-6);
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
  }
</style>
