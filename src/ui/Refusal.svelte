<script lang="ts">
  interface Props {
    id: string;
    text: string | undefined;
    /** On top of what follows, so that nothing moves, at this side of a parent with a position. */
    floating?: 'start' | 'end';
  }

  let { id, text, floating }: Props = $props();

  function showInView(note: HTMLElement): void {
    note.scrollIntoView({ block: 'nearest' });
  }
</script>

<!-- Always there, because screen readers only announce what changes in an existing element. -->
<div {id} role="alert">
  {#if text}
    <p class={[floating && 'floating', floating]} {@attach showInView}>{text}</p>
  {/if}
</div>

<style>
  p {
    width: fit-content;
    max-width: min(100%, var(--text-width));
    margin-top: var(--space-2);
    padding: var(--space-2) var(--space-3);
    color: var(--color-error);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
    background-color: var(--color-surface);
    border: 1px solid var(--color-error);
    border-radius: var(--radius-button);
  }

  .floating {
    position: absolute;
    top: 100%;
    z-index: 1;
    width: max-content;
    margin-top: 0;
    box-shadow: var(--shadow-panel);
  }

  .start {
    inset-inline-start: 0;
  }

  .end {
    inset-inline-end: 0;
  }
</style>
