<script lang="ts">
  import type { Section } from '../state/section';
  import type { Session } from '../state/session.svelte';
  import ExportMenu from './ExportMenu.svelte';
  import Icon from './Icon.svelte';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts, languageSetting } from './texts';

  let { session, section }: { session: Session; section: Section } = $props();

  const texts = $derived(getTexts().actions);
  const status = $derived(session.document.status);
  /** The manual has a chapter for every section, and one for starting. */
  const chapter = $derived(session.document.map ? section : 'start');

  /** Leaving a field would already take back a refused text, and undo then takes one step more. */
  function keepFocus(event: MouseEvent): void {
    event.preventDefault();
  }
</script>

<div class="island" role="group" aria-label={texts.label}>
  <!-- First, so that the buttons stay in their place when this text changes -->
  <span role="status">
    {#if status}
      <span class="status">
        {#if status !== 'new'}
          <Icon name={status === 'saved' ? 'check-lg' : 'record-fill'} />
        {/if}
        {texts.status[status]}
      </span>
    {/if}
  </span>
  <!-- Not `disabled`, because after the last step the focus would get lost -->
  <button
    class="control"
    type="button"
    title={texts.undo}
    aria-label={texts.undo}
    aria-disabled={!session.document.canUndo}
    onmousedown={keepFocus}
    onclick={() => session.document.undo()}
  >
    <Icon name="arrow-counterclockwise" />
  </button>
  <button
    class="control"
    type="button"
    title={texts.redo}
    aria-label={texts.redo}
    aria-disabled={!session.document.canRedo}
    onmousedown={keepFocus}
    onclick={() => session.document.redo()}
  >
    <Icon name="arrow-clockwise" />
  </button>
  <span class="divider"></span>
  <button
    class="control"
    type="button"
    title={texts.save}
    disabled={!status}
    onkeydown={ignoreHeldEnter}
    onclick={onFirstClick(() => void session.actions.save())}
  >
    <span class="save-icon">
      <Icon name="floppy" />
      {#if status && status !== 'new'}
        <span class="badge">
          <Icon name={status === 'saved' ? 'check-lg' : 'record-fill'} />
        </span>
      {/if}
    </span>
    <span class="visually-hidden-when-narrow">{texts.save}</span>
  </button>
  <ExportMenu {session} />
  <a
    class="control"
    href="./manual.{languageSetting.current}.html#{chapter}"
    target="_blank"
    rel="noopener noreferrer"
    title={texts.help}
  >
    <Icon name="question-circle" /><span class="visually-hidden-when-narrow">{texts.help}</span>
    <span class="visually-hidden">{getTexts().menu.opensInNewTab}</span>
  </a>
</div>

<style>
  .island {
    display: flex;
    align-items: center;
    padding: calc(var(--island-padding) - 1px);
  }

  .status {
    display: flex;
    gap: var(--space-1);
    align-items: center;
    padding-inline: var(--space-2) var(--space-3);
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
    white-space: nowrap;
    --icon-size: var(--icon-size-small);
  }

  .save-icon {
    position: relative;
    display: flex;
    color: var(--color-text-secondary);
  }

  .badge {
    display: none;
  }

  .divider {
    align-self: stretch;
    margin: var(--space-2) var(--space-1);
    border-inline-start: 1px solid var(--color-divider);
  }

  /* No room for the text, so a mark on the button takes its place */
  @media (width < 64rem) {
    .status {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
    }

    .badge {
      position: absolute;
      top: var(--badge-offset);
      right: var(--badge-offset);
      display: flex;
      padding: 1px;
      color: var(--color-on-accent-tint);
      background-color: var(--color-surface);
      border-radius: var(--radius-round);
      --icon-size: var(--icon-size-badge);
    }
  }

  @media (width < 48rem) {
    .divider {
      display: none;
    }
  }
</style>
