<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import type { Id, Skill, SkillsMap } from '../core/schema';
  import type { Session } from '../state/session.svelte';
  import { getVisibleTitle } from './document-texts';
  import { Feedback, type SpecificationChange } from './feedback.svelte';
  import { focusFirst } from './focus';
  import Icon from './Icon.svelte';
  import { hasOpenList } from './open-list';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import SpecificationEditor from './SpecificationEditor.svelte';
  import SpecificationReader from './SpecificationReader.svelte';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    map: SkillsMap;
    skill: Skill;
    /** Whether the panel takes the place of the sheet, which is then out of reach. */
    isCovering: boolean;
  }

  /** Make this again every time that a skill opens, because that moves the focus here. */
  let { session, map, skill, isCovering }: Props = $props();

  const texts = $derived(getTexts().specification);
  const panel = $derived(session.panel);
  const headingId = $props.id();
  /** The learning outcomes that the user unfolded. All start folded, so that they are all in view. */
  const unfolded = new SvelteSet<Id>();
  const feedback = untrack(() => new Feedback<SpecificationChange>(session));

  let element: HTMLElement;

  /**
   * Without scrolling, because that would take the notices above the panel out of view. The panel is
   * in view already, except where it is a normal part of the page.
   */
  function takeFocus(panelElement: HTMLElement): void {
    const preventScroll = getComputedStyle(panelElement).position !== 'static';
    panelElement.focus({ preventScroll });
  }

  function toggleEditing(): void {
    feedback.clear();
    if (panel.isEditing) panel.stopEditing();
    else panel.startEditing();
  }

  function close(): void {
    const { id } = skill;
    panel.close();
    void focusFirst(`skill-${id}`);
  }

  function handleKey(event: KeyboardEvent): void {
    const { target } = event;
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    if (!(target instanceof Node) || !element.contains(target) || hasOpenList(target)) return;
    close();
  }

  /**
   * Below notices, the panel can continue behind the dock. The browser itself does not scroll to a
   * field that is partly in view.
   */
  function handleKeyRelease({ key, target }: KeyboardEvent): void {
    if (key !== 'Tab' || !isCovering || !(target instanceof HTMLElement)) return;
    if (target !== element && element.contains(target)) target.scrollIntoView({ block: 'nearest' });
  }

  // Undo and redo can take away the field with the focus. This runs before the page changes.
  $effect.pre(() => {
    void skill;
    if (!element?.contains(document.activeElement)) return;
    void tick().then(() => {
      if (element?.isConnected && document.activeElement === document.body) element.focus();
    });
  });

  // A narrower window can put the panel on top of the field or button with the focus.
  $effect(() => {
    if (isCovering && document.activeElement?.closest('[inert]')) element.focus();
  });
</script>

<svelte:window onkeydown={handleKey} onkeyup={handleKeyRelease} />

<section
  bind:this={element}
  data-skill={skill.id}
  role={isCovering ? 'main' : 'complementary'}
  tabindex="-1"
  aria-labelledby={headingId}
  {@attach takeFocus}
>
  <div class="bar">
    <p>{texts.label}</p>
    <button
      class="button"
      type="button"
      onkeydown={ignoreHeldEnter}
      onclick={onFirstClick(toggleEditing)}
    >
      <Icon name={panel.isEditing ? 'check-lg' : 'pencil'} />
      {panel.isEditing ? texts.done : texts.edit}
    </button>
    <button class="button" type="button" onclick={close}>
      <Icon name="x-lg" />{texts.close}
    </button>
  </div>
  <div class="content">
    {#if isCovering}
      <h1 class="visually-hidden">{getVisibleTitle(map.title, getTexts().mapping)}</h1>
    {/if}
    <h2 id={headingId}>{skill.name}</h2>
    <!-- The other way of showing the skill gets a new chance when this one does not work. -->
    {#key panel.isEditing}
      <svelte:boundary>
        {#if panel.isEditing}
          <SpecificationEditor {session} {map} {skill} {unfolded} {feedback} />
        {:else}
          <SpecificationReader {map} {skill} {unfolded} />
        {/if}
        {#snippet failed()}
          <p>{getTexts().broken.work}</p>
        {/snippet}
      </svelte:boundary>
    {/key}
  </div>
  <p class="visually-hidden" role="status">
    {feedback.change ? `${texts.changes[feedback.change.code]} ${feedback.change.count}.` : ''}
  </p>
</section>

<style>
  section {
    /* Next to the sheet, between the islands and the dock */
    position: sticky;
    top: calc(var(--island-height) + 2 * var(--page-margin-block));
    /* Above the sheet and below the islands. Not higher, because in a grid this also counts for a
       panel that is part of the page, and that would then cover the dock. */
    z-index: 0;
    align-self: start;
    width: var(--panel-width);
    /* The islands stand lower as long as the brand bar is in view. In a short page the panel leaves that
       room free, so that opening it does not make the page scroll. In a long one it uses all room. */
    height: calc(var(--panel-height) - var(--brand-bar-room));
    min-height: min(100%, var(--panel-height));
    margin-inline-end: var(--page-margin-inline);
    padding: 0 var(--space-6) var(--space-6);
    /* At the top of the page it can continue behind the dock, so at its end the page scrolls along. */
    overflow-y: auto;
    /* Keeps what gets the focus clear of the bar */
    scroll-padding-block: calc(var(--control-size) + 2 * var(--space-3) + var(--space-8))
      var(--space-6);
    background-color: var(--color-paper);
    border: 1px solid var(--color-track);
    border-radius: var(--radius-area);
  }

  .bar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin-inline: calc(-1 * var(--space-6));
    padding: var(--space-3) var(--space-6);
    background-color: var(--color-paper);
    border-bottom: 1px solid var(--color-track);
  }

  .bar > p {
    flex: 1;
    color: var(--color-ink-muted);
  }

  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    padding-top: var(--space-4);
    container-type: inline-size;
  }

  h2 {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-bold);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .content :global(h3) {
    margin: var(--space-3) 0 0;
    font-size: var(--font-size-normal);
    font-weight: var(--font-weight-bold);
  }

  .content :global(label) {
    display: block;
    margin-bottom: var(--space-1);
  }

  .content :global(.button) {
    justify-self: start;
  }

  /* No room next to the sheet, so on top of it */
  @media (width < 80rem) {
    section {
      position: fixed;
      right: var(--page-margin-inline);
      border: var(--border-on-top);
      max-width: calc(100% - 2 * var(--page-margin-inline));
      margin: 0;
    }
  }

  /* From the bottom of the screen, as high as needed */
  @media (width < 40rem) {
    section {
      top: auto;
      bottom: calc(var(--dock-height) + 2 * var(--page-margin-block));
      width: 100%;
      height: auto;
      min-height: 0;
      /* Also below the islands when the brand bar is in view */
      max-height: calc(var(--panel-height) - var(--brand-bar-room));
      overscroll-behavior: contain;
      padding-inline: var(--space-4);
    }

    .bar {
      margin-inline: calc(-1 * var(--space-4));
      padding-inline: var(--space-4);
    }
  }

  /* Stays in the row of the sheet, so that it never covers the notices above that. In px, because with
     enlarged text this is also for a window that counts as a small screen. */
  @media (width >= 640px) and (width < 80rem) {
    section {
      position: sticky;
      top: calc(var(--island-height) + 2 * var(--page-margin-block));
      right: auto;
      bottom: auto;
      justify-self: end;
      margin-inline-end: var(--page-margin-inline);
      overscroll-behavior: auto;
    }
  }

  /* The islands and the dock scroll along with the page here, and then so does the panel. */
  @media (height < 25rem), (width < calc(1.5rem + 320px)), (width < calc(9rem + 152px)) {
    section {
      position: static;
      height: auto;
      min-height: 0;
      max-height: none;
      overflow: visible;
    }

    .bar {
      position: static;
    }
  }

  @media (height < 25rem) and (width < 80rem),
    (width < calc(1.5rem + 320px)),
    (width < calc(9rem + 152px)) {
    section {
      justify-self: center;
    }
  }
</style>
