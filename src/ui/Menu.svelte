<script lang="ts">
  import { tick } from 'svelte';
  import { version } from '../../package.json';
  import { languages } from '../core/language';
  import { languageNames } from '../i18n/index';
  import type { Session } from '../state/session.svelte';
  import Icon from './Icon.svelte';
  import MenuButton from './MenuButton.svelte';
  import { getTexts, languageSetting } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().menu);

  /** Closes the menu first, so that the focus returns to its button after a question. */
  async function choose(
    action: 'create' | 'open' | 'copy' | 'openExample',
    close: () => void,
  ): Promise<void> {
    close();
    const previousId = session.document.map?.id;
    const place = scrollY;
    await session.actions[action]();
    if (session.document.map?.id === previousId) return;
    await tick();
    // Another mapping starts at the top, but in a copy the user goes on in the same place. Safari loses
    // that place, because a new container is empty until its width is known.
    scrollTo(0, action === 'copy' ? place : 0);
  }
</script>

<MenuButton side="start" aria-label={texts.label}>
  <Icon name="list" />
  {#snippet menu(close)}
    <ul>
      <li>
        <button
          class="control"
          type="button"
          disabled={!session.isReady}
          onclick={() => choose('create', close)}
        >
          <Icon name="file-earmark-plus" />{texts.newMapping}
        </button>
      </li>
      <li>
        <button
          class="control"
          type="button"
          disabled={!session.isReady}
          onclick={() => choose('open', close)}
        >
          <Icon name="folder2-open" />{texts.openFile}
        </button>
      </li>
      <li>
        <button
          class="control"
          type="button"
          disabled={!session.document.map}
          onclick={() => choose('copy', close)}
        >
          <Icon name="files" />{texts.makeCopy}
        </button>
      </li>
      <li class="divided">
        <button
          class="control"
          type="button"
          disabled={!session.isReady}
          onclick={() => choose('openExample', close)}
        >
          <Icon name="easel" />{texts.example}
        </button>
      </li>
      <li>
        <a
          class="control"
          href="./manual.{languageSetting.current}.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="book" />{texts.manual}
          <span class="visually-hidden">{texts.opensInNewTab}</span>
          <span class="external"><Icon name="box-arrow-up-right" /></span>
        </a>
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
  {/snippet}
</MenuButton>

<style>
  .divided {
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: 1px solid var(--color-track);
  }

  .external {
    display: flex;
    margin-inline-start: auto;
    color: var(--color-ink-muted);
    --icon-size: var(--icon-size-small);
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-inline: var(--space-2);
    padding: var(--space-2) var(--space-2) var(--space-2) 0;
    border-top: 1px solid var(--color-track);
  }

  .languages {
    display: flex;
    gap: var(--space-1);
  }

  p {
    color: var(--color-ink-muted);
  }
</style>
