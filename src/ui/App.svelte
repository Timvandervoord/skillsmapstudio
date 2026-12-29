<script lang="ts">
  import { tick } from 'svelte';
  import { createAutosaveStore } from '../platform/autosave-store';
  import { createFileStore } from '../platform/create-file-store';
  import { claimTabSlot } from '../platform/tab-slot';
  import { watchPage } from '../state/page-events';
  import { findSection } from '../state/section';
  import { Session } from '../state/session.svelte';
  import Actions from './Actions.svelte';
  import Broken from './Broken.svelte';
  import Dialog from './Dialog.svelte';
  import Dock from './Dock.svelte';
  import { createDocumentTexts } from './document-texts';
  import Logo from './Logo.svelte';
  import Menu from './Menu.svelte';
  import Notices from './Notices.svelte';
  import { findShortcut } from './shortcuts';
  import Start from './Start.svelte';
  import { getTexts, languageSetting } from './texts';
  import Workspace from './Workspace.svelte';
  import './styles/base.css';

  const session = new Session(
    { files: createFileStore(), autosaves: createAutosaveStore(), claimTabSlot },
    () => createDocumentTexts(getTexts()),
  );
  void session.start();
  $effect(() => watchPage(session));

  let app: HTMLElement;
  let hash = $state(location.hash);
  const section = $derived(findSection(hash));
  const map = $derived(session.document.map);

  $effect(() => {
    document.documentElement.lang = languageSetting.current;
  });

  /** The button that had the focus disappears together with the start window. */
  async function leaveStart(action: Promise<void>): Promise<void> {
    await action;
    await tick();
    if (!map) return;
    app.querySelector('main')?.focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function handleShortcut(event: KeyboardEvent): void {
    const shortcut = findShortcut(event);
    if (!shortcut) return;
    // Also when nothing follows: the browser would save the page, or undo in only one text field.
    event.preventDefault();
    const { question, notice } = session.conversation;
    if (question || notice) return;
    if (shortcut !== 'save') session.document[shortcut]();
    else if (!event.repeat) void session.actions.save();
  }
</script>

<svelte:window onhashchange={() => (hash = location.hash)} onkeydown={handleShortcut} />

<svelte:head>
  <title>{map ? `${getTexts().sections[section].name} – ` : ''}SkillsMapStudio</title>
</svelte:head>

<div bind:this={app} class="app">
  <header>
    <div class="brand island">
      <Menu {session} />
      <Logo />
      <span class="name visually-hidden-when-narrow">SkillsMapStudio</span>
    </div>
    <Actions {session} />
  </header>
  <Notices {session} />
  {#if map}
    <!-- Another part or another mapping gets a new chance when this one could not be shown. -->
    {#key `${section} ${map.id}`}
      <svelte:boundary>
        <Workspace document={session.document} {section} />
        {#snippet failed()}
          <Broken />
        {/snippet}
      </svelte:boundary>
    {/key}
    <Dock current={section} />
  {:else if session.isReady}
    <Start
      hasAutosave={!session.autosave.problem}
      oncreate={() => leaveStart(session.actions.create())}
      onopen={() => leaveStart(session.actions.open())}
    />
  {:else}
    <main class="loading">{getTexts().start.loading}</main>
  {/if}
</div>

<Dialog conversation={session.conversation} hasDocument={map !== undefined} />

<style>
  .app {
    display: grid;
    grid-template-rows: auto auto 1fr auto;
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

  /* Usually starting takes so little time that this text would only flash */
  .loading {
    padding: var(--space-8);
    text-align: center;
    animation: appear 0s 1s both;
  }

  @keyframes appear {
    from {
      visibility: hidden;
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
