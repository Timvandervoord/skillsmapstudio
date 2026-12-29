<script lang="ts">
  import { version } from '../../package.json';
  import { languages } from '../core/language';
  import { languageNames } from '../i18n/index';
  import type { Session } from '../state/session.svelte';
  import Icon from './Icon.svelte';
  import { getTexts, languageSetting } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().menu);

  let button: HTMLButtonElement;
  let menu: HTMLElement;

  // The browser itself handles Escape and a click outside. Leaving with the Tab key has to be
  // added, because an open menu would cover what has focus.
  function closeWhenFocusLeaves({ relatedTarget }: FocusEvent): void {
    if (!(relatedTarget instanceof Node)) return;
    if (!menu.contains(relatedTarget) && !button.contains(relatedTarget)) menu.hidePopover();
  }

  /** Closes the menu first, so that the focus returns to its button after a question. */
  function choose(action: 'create' | 'open' | 'copy'): void {
    menu.hidePopover();
    void session.actions[action]();
  }
</script>

<button
  bind:this={button}
  class="control"
  type="button"
  popovertarget="menu"
  aria-label={texts.label}
>
  <Icon name="list" />
</button>

<div bind:this={menu} id="menu" popover="auto" onfocusout={closeWhenFocusLeaves}>
  <ul>
    <li>
      <button
        class="control"
        type="button"
        disabled={!session.isReady}
        onclick={() => choose('create')}
      >
        <Icon name="file-earmark-plus" />{texts.newMapping}
      </button>
    </li>
    <li>
      <button
        class="control"
        type="button"
        disabled={!session.isReady}
        onclick={() => choose('open')}
      >
        <Icon name="folder2-open" />{texts.openFile}
      </button>
    </li>
    <li>
      <button
        class="control"
        type="button"
        disabled={!session.document.map}
        onclick={() => choose('copy')}
      >
        <Icon name="files" />{texts.makeCopy}
      </button>
    </li>
    <li class="divided">
      <button class="control" type="button" disabled>
        <Icon name="easel" />{texts.example}
      </button>
    </li>
    <li>
      <button class="control" type="button" disabled>
        <Icon name="book" />{texts.manual}
      </button>
    </li>
    <li>
      <a
        class="control"
        href="https://github.com/Timvandervoord/skillsmapstudio"
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon name="code-slash" />{texts.sourceCode}
        <span class="visually-hidden">{texts.opensInNewTab}</span>
        <span class="external"><Icon name="box-arrow-up-right" /></span>
      </a>
    </li>
    <li>
      <a class="control" href="./licenses.txt" target="_blank" rel="noopener noreferrer">
        <Icon name="file-earmark-text" />{texts.licenses}
        <span class="visually-hidden">{texts.opensInNewTab}</span>
        <span class="external"><Icon name="box-arrow-up-right" /></span>
      </a>
    </li>
  </ul>

  <div class="footer">
    <div class="languages" role="group" aria-label={texts.language}>
      {#each languages as language (language)}
        <button
          class="control"
          type="button"
          lang={language}
          aria-label="{language.toUpperCase()}, {languageNames[language]}"
          aria-pressed={language === languageSetting.current}
          onclick={() => languageSetting.change(language)}
        >
          {language.toUpperCase()}
        </button>
      {/each}
    </div>
    <p>{texts.version} {version}</p>
  </div>
</div>

<style>
  [popover] {
    inset: calc(var(--page-margin-block) + var(--island-height) + var(--space-2)) auto auto
      var(--page-margin-inline);
    width: var(--menu-width);
    max-height: calc(100dvh - var(--island-height) - 2 * var(--page-margin-block) - var(--space-2));
    margin: 0;
    padding: 0;
    color: var(--color-text);
    background-color: var(--color-surface);
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-island);
    box-shadow: var(--shadow-panel);
  }

  [popover]:popover-open {
    display: flex;
    flex-direction: column;
  }

  /* Only the list scrolls, so that the languages stay in view in a low window */
  ul {
    min-height: 0;
    padding: var(--space-2);
    overflow-y: auto;
  }

  li .control {
    gap: var(--space-3);
    justify-content: flex-start;
    width: 100%;
  }

  .divided {
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: 1px solid var(--color-divider);
  }

  .external {
    display: flex;
    margin-inline-start: auto;
    color: var(--color-text-secondary);
    --icon-size: var(--icon-size-small);
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-inline: var(--space-2);
    padding: var(--space-2) var(--space-2) var(--space-2) 0;
    border-top: 1px solid var(--color-divider);
  }

  .languages {
    display: flex;
    gap: var(--space-1);
  }

  p {
    color: var(--color-text-secondary);
    font-size: var(--font-size-small);
  }
</style>
