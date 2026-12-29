<script lang="ts">
  import type { Conversation } from '../state/conversation.svelte';
  import ChoiceField from './ChoiceField.svelte';
  import { describeNotice, describeQuestion } from './describe-message';
  import { hasOpenList } from './open-list';
  import { ignoreHeldEnter, onFirstClick } from './single-press';
  import { getTexts } from './texts';

  let { conversation, hasDocument }: { conversation: Conversation; hasDocument: boolean } =
    $props();

  const message = $derived(conversation.question ?? conversation.notice);
  const content = $derived.by(() => {
    const { question, notice } = conversation;
    if (question) return describeQuestion(question, getTexts().dialogs);
    if (!notice) return undefined;
    return describeNotice(notice, hasDocument, () => conversation.dismissNotice(), getTexts());
  });

  let dialog: HTMLDialogElement;
  let choiceField = $state<ChoiceField>();

  // The element always stays in the page, because closing it is what returns the focus.
  $effect(() => {
    if (dialog.open) dialog.close();
    if (!message) return;
    dialog.showModal();
    // The browser scrolls to the button with the focus, but the question comes first.
    dialog.scrollTop = 0;
  });

  // Not left to the browser: Chromium closes a window at the second Escape, whatever the page says.
  function handleKey(event: KeyboardEvent): void {
    if (!content) return;
    ignoreHeldEnter(event);
    if (event.key !== 'Escape' || hasOpenList(event.target)) return;
    event.preventDefault();
    content.cancel?.run();
  }

  /** Other ways to close a window, such as the back button of Android. */
  function handleCancel(event: Event): void {
    event.preventDefault();
    // The Escape key can end up here too, and in an open list it only closes that list.
    if (!hasOpenList(document.activeElement)) content?.cancel?.run();
  }

  /** The browser closed the window although there is no answer yet. */
  function handleClose(): void {
    if (!content || dialog.open) return;
    if (content.cancel) content.cancel.run();
    else dialog.showModal();
  }
</script>

<svelte:window onkeydown={handleKey} />

<dialog
  bind:this={dialog}
  aria-labelledby="dialog-heading"
  aria-describedby="dialog-text"
  oncancel={handleCancel}
  onclose={handleClose}
>
  {#if content}
    <h2 id="dialog-heading">{content.heading}</h2>
    <div id="dialog-text" class="text">
      {#each content.paragraphs as paragraph (paragraph)}
        <p>{paragraph}</p>
      {/each}
    </div>
    {#if content.choice}
      <!-- Another question starts without a choice -->
      {#key message}
        <ChoiceField bind:this={choiceField} choice={content.choice} />
      {/key}
    {/if}
    <!-- Run directly from the click: otherwise the browser does not let the user choose a file. -->
    <div class="buttons">
      {#if content.choice}
        <button
          class="button primary"
          type="button"
          onclick={onFirstClick(() => choiceField?.confirm())}
        >
          {content.choice.confirm.label}
        </button>
      {/if}
      {#each content.actions as { label, run }, index (label)}
        <button
          class={['button', { primary: index === 0 }]}
          type="button"
          onclick={onFirstClick(run)}
        >
          {label}
        </button>
      {/each}
      {#if content.cancel}
        <button class="button" type="button" onclick={onFirstClick(content.cancel.run)}>
          {content.cancel.label}
        </button>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog {
    width: min(var(--dialog-width), 100% - 2 * var(--page-margin-inline));
    max-width: none;
    max-height: calc(100dvh - 2 * var(--page-margin-block));
    padding: var(--space-6);
    color: var(--color-text);
    background-color: var(--color-surface);
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-panel);
    box-shadow: var(--shadow-panel);
  }

  dialog::backdrop {
    background-color: var(--color-backdrop);
  }

  h2 {
    font-size: var(--font-size-section);
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .text {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-3);
    overflow-wrap: anywhere;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-6);
  }

  @media print {
    dialog {
      display: none;
    }
  }

  @media (width < 48rem) {
    dialog {
      padding: var(--space-4);
    }

    .buttons {
      flex-direction: column;
    }
  }
</style>
