<script lang="ts">
  import type { OpenDocument } from '../state/open-document.svelte';
  import { hasContentFor, type Section } from '../state/section';
  import Icon from './Icon.svelte';
  import MappingField from './MappingField.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { document, section }: { document: OpenDocument; section: Section } = $props();

  const texts = $derived(getTexts());
  const hasContent = $derived(document.map !== undefined && hasContentFor(section, document.map));
</script>

<main class="sheet" tabindex="-1">
  <MappingField {document} field="title" />
  <MappingField {document} field="description" />

  <section>
    <h2>{texts.sections[section].name}</h2>
    <div class="empty">
      <Icon name={sectionIcons[section]} large />
      <p>
        {#if hasContent}
          {texts.sections[section].kept}
          {texts.sections.notShown}
        {:else}
          {texts.sections[section].empty}
        {/if}
      </p>
    </div>
  </section>
</main>

<style>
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
