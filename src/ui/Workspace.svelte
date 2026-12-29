<script lang="ts">
  import type { Section } from '../state/section';
  import type { Session } from '../state/session.svelte';
  import GapsSection from './GapsSection.svelte';
  import LevelsSection from './LevelsSection.svelte';
  import MappingField from './MappingField.svelte';
  import MappingSection from './MappingSection.svelte';
  import ProfileSection from './ProfileSection.svelte';
  import SkillsSection from './SkillsSection.svelte';
  import { getTexts } from './texts';

  let { session, section }: { session: Session; section: Section } = $props();

  const texts = $derived(getTexts());
  const document = $derived(session.document);
</script>

<main class="sheet" tabindex="-1">
  <MappingField {document} field="title" />
  <MappingField {document} field="description" />

  <section>
    <h2>{texts.sections[section].name}</h2>
    {#if section === 'skills'}
      <SkillsSection {session} />
    {:else if section === 'levels'}
      <LevelsSection {session} />
    {:else if section === 'mapping'}
      <MappingSection {session} />
    {:else if section === 'gaps'}
      <GapsSection {session} />
    {:else}
      <ProfileSection {session} />
    {/if}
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
</style>
