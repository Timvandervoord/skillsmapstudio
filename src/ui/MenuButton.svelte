<!-- A button in an island with a menu below it, which lies on top of the page. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { ignoreHeldEnter } from './single-press';

  interface Props extends HTMLButtonAttributes {
    /** The side of the page where the island is. */
    side: 'start' | 'end';
    children: Snippet;
    /** Gets a function that closes the menu and returns the focus to the button. */
    menu: Snippet<[close: () => void]>;
  }

  let { side, children, menu: content, ...attributes }: Props = $props();

  const id = $props.id();
  let button: HTMLButtonElement;
  let menu: HTMLElement;
  let isOpen = $state(false);
  /** Not always the same, because the islands start below the brand bar. */
  let buttonBottom = $state(0);

  function followButton(): void {
    if (isOpen) buttonBottom = button.getBoundingClientRect().bottom;
  }

  // The browser itself handles Escape and a click outside. Leaving with the Tab key has to be
  // added, because an open menu would cover what has focus.
  function closeWhenFocusLeaves({ relatedTarget }: FocusEvent): void {
    if (!(relatedTarget instanceof Node)) return;
    if (!menu.contains(relatedTarget) && !button.contains(relatedTarget)) close();
  }

  // Firefox does not scroll to an item that is already partly in view. Not after a click, because the
  // item would move away from the pointer.
  function showWholeItem({ target }: FocusEvent): void {
    if (target instanceof HTMLElement && target.matches(':focus-visible')) {
      target.scrollIntoView({ block: 'nearest' });
    }
  }

  function close(): void {
    menu.hidePopover();
  }
</script>

<svelte:window onscroll={followButton} onresize={followButton} />

<button
  {...attributes}
  bind:this={button}
  class="control"
  type="button"
  popovertarget={id}
  onkeydown={ignoreHeldEnter}
>
  {@render children()}
</button>

<!-- The content comes before it opens, and goes after it closed: until then it can have the focus -->
<div
  bind:this={menu}
  {id}
  class={side}
  popover="auto"
  style:--button-bottom="{buttonBottom}px"
  onfocusin={showWholeItem}
  onfocusout={closeWhenFocusLeaves}
  onbeforetoggle={({ newState }) => {
    if (newState !== 'open') return;
    isOpen = true;
    followButton();
  }}
  ontoggle={({ newState }) => (isOpen = newState === 'open')}
>
  {#if isOpen}
    {@render content(close)}
  {/if}
</div>

<style>
  [popover] {
    --control-padding: var(--space-3);
    /* Always below the island. On top of its own button, a second click would choose an item. */
    --menu-top: calc(var(--button-bottom) + var(--island-padding) + var(--space-2));
    top: var(--menu-top);
    bottom: auto;
    width: var(--menu-width);
    max-width: calc(100vw - 2 * var(--page-margin-inline));
    max-height: calc(100dvh - var(--menu-top) - var(--page-margin-block));
    margin: 0;
    padding: 0;
    color: var(--color-ink);
    background-color: var(--color-paper);
    border: var(--border-on-top);
    border-radius: var(--radius-block);
  }

  .start {
    inset-inline: var(--page-margin-inline) auto;
  }

  .end {
    inset-inline: auto var(--page-margin-inline);
  }

  /* There the islands can stand below each other, see App.svelte */
  @media (width < calc(1.5rem + 320px)), (width < calc(9rem + 152px)) {
    .end {
      inset-inline: var(--page-margin-inline) auto;
    }
  }

  [popover]:popover-open {
    display: flex;
    flex-direction: column;
  }

  /* Only the list scrolls, so that what stands below it stays in view */
  [popover] > :global(ul) {
    min-height: 0;
    padding: var(--space-2);
    overflow-y: auto;
    /* Room for the ring around an item */
    scroll-padding-block: var(--space-2);
  }

  /* In a low window the whole menu scrolls, because what stands below the list would leave too little
     room for its items */
  @media (height < 25rem) {
    [popover] {
      overflow-y: auto;
      scroll-padding-block: var(--space-2);
    }

    [popover] > :global(*) {
      flex: none;
    }

    [popover] > :global(ul) {
      overflow-y: visible;
    }

    /* So that an item of two lines still fits with large text */
    [popover] :global(li .control) {
      line-height: 1.2;
    }
  }

  [popover] :global(li .control) {
    gap: var(--space-3);
    justify-content: flex-start;
    width: 100%;
  }
</style>
