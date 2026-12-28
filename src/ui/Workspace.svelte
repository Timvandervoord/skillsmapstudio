<script lang="ts">
  import type { Section } from '../state/section';
  import Icon from './Icon.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { section }: { section: Section } = $props();

  const texts = $derived(getTexts());
</script>

<main>
  <h1>{texts.mapping.untitled}</h1>
  <p class="description">{texts.mapping.description}</p>

  <section>
    <h2>{texts.sections[section].name}</h2>
    <div class="empty">
      <Icon name={sectionIcons[section]} large />
      <p>{texts.sections[section].empty}</p>
    </div>
  </section>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    width: calc(100% - 2 * var(--page-margin-inline));
    margin-inline: auto;
    padding: var(--sheet-padding);
    background-color: var(--color-surface);
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-panel);
    box-shadow: var(--shadow-panel);
  }

  h1 {
    font-size: var(--font-size-title);
    font-weight: var(--font-weight-semibold);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .description {
    max-width: var(--text-width);
    margin-top: var(--space-1);
    color: var(--color-text-secondary);
  }

  section {
    display: flex;
    flex: 1;
    flex-direction: column;
    margin-top: var(--space-6);
    padding-top: var(--space-6);
    border-top: 1px solid var(--color-divider);
  }

  h2 {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
  }

  .empty {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    align-items: center;
    justify-content: center;
    padding-block: var(--space-8);
    color: var(--color-text-secondary);
    text-align: center;
  }

  .empty p {
    max-width: var(--text-width-short);
    text-wrap: balance;
  }
</style>
