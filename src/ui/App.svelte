<script lang="ts">
  import { findSection } from '../state/section';
  import Actions from './Actions.svelte';
  import Dock from './Dock.svelte';
  import Logo from './Logo.svelte';
  import Menu from './Menu.svelte';
  import { getTexts, languageSetting } from './texts';
  import Workspace from './Workspace.svelte';
  import './styles/base.css';

  let hash = $state(location.hash);
  const section = $derived(findSection(hash));

  $effect(() => {
    document.documentElement.lang = languageSetting.current;
  });
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<svelte:head>
  <title>{getTexts().sections[section].name} – SkillsMapStudio</title>
</svelte:head>

<div class="app">
  <header>
    <div class="brand island">
      <Menu />
      <Logo />
      <span class="name visually-hidden-when-narrow">SkillsMapStudio</span>
    </div>
    <Actions />
  </header>
  <Workspace {section} />
  <Dock current={section} />
</div>

<style>
  .app {
    display: grid;
    grid-template-rows: auto 1fr auto;
    grid-template-columns: minmax(0, 1fr);
    min-height: 100dvh;
  }

  header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    justify-content: space-between;
    padding: var(--page-margin-block) var(--page-margin-inline);
    /* The page between the islands stays usable */
    pointer-events: none;
  }

  header > :global(*) {
    pointer-events: auto;
  }

  .brand {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    padding: calc(var(--island-padding) - 1px);
    padding-inline-end: var(--space-4);
  }

  .name {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
    /* So that large text does not make the island higher than its buttons */
    line-height: 1;
  }

  @media (width < 48rem) {
    .brand {
      padding-inline-end: var(--space-2);
    }
  }

  /* On a low screen, or strongly zoomed in, fixed bars would leave no room for the page. The same
     goes when the islands do not fit next to each other. That takes 6 buttons, the logo and the
     space around them: the first width is for buttons of 44px, the second for buttons that are
     wider because their icon grew along with the text. */
  @media (height < 25rem), (width < calc(1.5rem + 320px)), (width < calc(9rem + 152px)) {
    header {
      position: static;
    }
  }
</style>
