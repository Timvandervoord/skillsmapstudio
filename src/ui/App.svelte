<script lang="ts">
  import { flushSync, tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { createAutosaveStore } from '../platform/autosave-store';
  import { createFileStore } from '../platform/create-file-store';
  import { createImageStore } from '../platform/image-store';
  import { printPage } from '../platform/print-page';
  import { hasSecureContext } from '../platform/secure-context';
  import { claimTabSlot } from '../platform/tab-slot';
  import { watchPage } from '../state/page-events';
  import { listFromHigh } from '../state/level-list';
  import { findSection } from '../state/section';
  import { Session } from '../state/session.svelte';
  import Actions from './Actions.svelte';
  import BrandBar from './BrandBar.svelte';
  import Broken from './Broken.svelte';
  import Dialog from './Dialog.svelte';
  import Dock from './Dock.svelte';
  import { describeReport } from './describe-report';
  import { createDocumentTexts } from './document-texts';
  import {
    createFocusKeeper,
    focusAfterLevel,
    focusAfterRole,
    focusAfterSkill,
    focusFirst,
  } from './focus';
  import GapReport from './GapReport.svelte';
  import Menu from './Menu.svelte';
  import Notices from './Notices.svelte';
  import ProfileReport from './ProfileReport.svelte';
  import { findShortcut } from './shortcuts';
  import Specification from './Specification.svelte';
  import Start from './Start.svelte';
  import { getTexts, languageSetting } from './texts';
  import Workspace from './Workspace.svelte';
  import './styles/base.css';

  const session = new Session(
    {
      files: createFileStore(),
      autosaves: createAutosaveStore(),
      images: createImageStore(),
      hasSecureContext,
      printPage,
      claimTabSlot,
    },
    () => createDocumentTexts(languageSetting.current),
  );
  void session.start();
  $effect(() => watchPage(session));

  let app: HTMLElement;
  let hash = $state(location.hash);
  const section = $derived(findSection(hash));
  const map = $derived(session.document.map);

  const { panel, printing } = session;
  const pageTitle = $derived.by(() => {
    if (!map) return 'SkillsMap Studio';
    if (printing.report) return describeReport(printing.report, map.title, getTexts());
    return `${getTexts().sections[section].name} – SkillsMap Studio`;
  });
  const hasRoomForPanel = new MediaQuery('(width >= 80rem)');
  /** Whether the panel lies on top of the sheet, so that nobody can use the sheet. */
  const isCovered = $derived(panel.skill !== undefined && !hasRoomForPanel.current);

  // Undo and redo can take away the skill, level or role with the focus, in a list or in the panel. This
  // runs before the page changes.
  const skills = $derived(map?.skills ?? []);
  const levels = $derived(listFromHigh(map?.levels ?? []));
  const keepSkillFocus = createFocusKeeper('skill', (position) => {
    void focusAfterSkill(skills, position);
  });
  const keepLevelFocus = createFocusKeeper('level', (position) => {
    void focusAfterLevel(levels, position);
  });
  const roles = $derived(map?.roles ?? []);
  const keepRoleFocus = createFocusKeeper('role', (position, lost) => {
    void focusAfterRole(roles, position, lost);
  });
  $effect.pre(() => keepSkillFocus(skills.map(({ id }) => id)));
  $effect.pre(() => keepLevelFocus(levels.map(({ level }) => level.id)));
  $effect.pre(() => keepRoleFocus(roles.map(({ id }) => id)));

  /** Closes the panel if it lies on top of the part that the user asks for. */
  function uncoverSheet(): void {
    if (!isCovered) return;
    const hadFocus = document.activeElement?.closest('[data-skill]');
    panel.close();
    if (hadFocus) void focusFirst();
  }

  function showSection(): void {
    const previous = section;
    hash = location.hash;
    if (section !== previous) scrollTo(0, 0);
    printing.forget();
    uncoverSheet();
  }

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

<!-- The browser prints what is in the page as soon as these events are over, so they cannot wait. -->
<svelte:window
  onhashchange={showSection}
  onkeydown={handleShortcut}
  onkeydowncapture={() => printing.forget()}
  onpointerdowncapture={() => printing.forget()}
  onbeforeprint={() => flushSync(() => printing.start(section))}
  onafterprint={() => flushSync(() => printing.finish())}
/>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<div bind:this={app} class={['app', { 'has-panel': panel.skill, 'has-report': printing.report }]}>
  <header>
    <div class="bar"><BrandBar /></div>
    <div class="islands">
      <div class="app-name island">
        <Menu {session} />
        <span class="name visually-hidden-when-narrow">SkillsMap Studio</span>
      </div>
      <Actions {session} {section} />
    </div>
  </header>
  <Notices {session} />
  {#if map}
    <!-- Another part or another mapping gets a new chance when this one could not be shown. -->
    <div class="part" inert={isCovered}>
      {#key `${section} ${map.id}`}
        <svelte:boundary>
          <Workspace {session} {section} />
          {#snippet failed()}
            <Broken />
          {/snippet}
        </svelte:boundary>
      {/key}
    </div>
    {#if panel.skill}
      {#key panel.opening}
        <Specification {session} {map} skill={panel.skill} isCovering={isCovered} />
      {/key}
    {/if}
    <Dock current={section} onstay={uncoverSheet} />
  {:else if session.isReady || session.needsSecureContext}
    <Start
      needsSecureContext={session.needsSecureContext}
      hasAutosave={!session.autosave.problem}
      oncreate={() => leaveStart(session.actions.create())}
      onopen={() => leaveStart(session.actions.open())}
      onexample={() => leaveStart(session.actions.openExample())}
    />
  {:else}
    <main class="loading">{getTexts().start.loading}</main>
  {/if}
</div>

{#if map && printing.report}
  <svelte:boundary>
    {#if printing.report === 'profile'}
      <ProfileReport {session} {map} />
    {:else}
      <GapReport {session} {map} />
    {/if}
    {#snippet failed()}
      <Broken />
    {/snippet}
  </svelte:boundary>
{/if}

<Dialog conversation={session.conversation} hasDocument={map !== undefined} />

<style>
  .app {
    display: grid;
    /* The brand bar, the islands, the notices, the sheet and the dock */
    grid-template-rows: auto auto auto 1fr auto;
    grid-template-columns: minmax(0, 1fr);
    min-height: 100dvh;
  }

  /* Only there to make the sheet unreachable */
  .part {
    display: contents;
  }

  /* The panel covers it, except for a small piece around the dock */
  @media (width < 40rem) {
    .part[inert] {
      visibility: hidden;
    }
  }

  @media (width >= 80rem) {
    .has-panel {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    .bar,
    .islands,
    .has-panel > :global(nav) {
      grid-column: 1 / -1;
    }

    /* Next to the notices too, so that these do not push it behind the dock */
    .has-panel > :global(section) {
      grid-row: 3 / span 2;
      grid-column: 2;
    }

    .has-panel > :global(nav) {
      grid-row: 5;
    }
  }

  /* On top of the sheet and below the notices, which stay readable. In px, like in the panel. */
  @media (width >= 640px) and (width < 80rem) {
    .has-panel > :global(section),
    .has-panel > .part > :global(main) {
      grid-area: 4 / 1;
    }
  }

  /* Without a box, so that the brand bar scrolls away and the islands stay */
  header {
    display: contents;
  }

  .bar {
    margin: var(--brand-bar-margin) var(--page-margin-inline);
  }

  .islands {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    justify-content: space-between;
    /* The margin above belongs to the islands only when they stay behind alone */
    margin-top: calc(-1 * var(--page-margin-block));
    padding: var(--page-margin-block) var(--page-margin-inline);
    /* The page between the islands stays usable */
    pointer-events: none;
  }

  .islands > :global(*) {
    pointer-events: auto;
  }

  .app-name {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    padding: calc(var(--island-padding) - 1px);
    padding-inline-end: var(--space-5);
  }

  .name {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-bold);
    /* So that large text does not make the island higher than its buttons */
    line-height: 1;
    letter-spacing: var(--letter-spacing-title);
  }

  @media (width < 48rem) {
    .app-name {
      padding-inline-end: calc(var(--island-padding) - 1px);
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

  /* On a low or very narrow screen, or strongly zoomed in, fixed bars would leave no room for the
     page. From these widths on, the islands also fit next to each other. That takes 6 buttons and the
     space around them: the first width is for buttons of 44px, the second for buttons that are wider
     because their icon grew along with the text. */
  @media (height < 25rem), (width < calc(1.5rem + 320px)), (width < calc(9rem + 152px)) {
    .islands {
      position: static;
    }
  }

  /* Icons that grew along with the text are large enough without room beside them */
  @media (width < calc(9rem + 152px)) {
    .islands {
      --control-padding: 2px;
    }
  }

  /* There the panel scrolls along too, and takes the place of the sheet. */
  @media (height < 25rem) and (width < 80rem),
    (width < calc(1.5rem + 320px)),
    (width < calc(9rem + 152px)) {
    .has-panel > .part {
      display: none;
    }
  }

  /* Only the sheet, or only the report when there is one */
  @media print {
    .app {
      display: block;
      min-height: 0;
    }

    .app.has-report,
    .app > :global(:not(main, .part)) {
      display: none;
    }

    /* Also when the panel covers it on the screen */
    .has-panel > .part {
      display: contents;
      visibility: visible;
    }
  }
</style>
