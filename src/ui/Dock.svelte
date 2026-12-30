<script lang="ts">
  import { sections, type Section } from '../state/section';
  import Icon from './Icon.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  interface Props {
    current: Section;
    /** The user chooses the part that is open already, so the address stays the same. */
    onstay: () => void;
  }

  let { current, onstay }: Props = $props();

  const texts = $derived(getTexts().sections);
</script>

<nav aria-label={texts.label}>
  <ul>
    {#each sections as section (section)}
      <li>
        <a
          class="control"
          href="#{section}"
          title={texts[section].name}
          aria-current={section === current ? 'page' : undefined}
          onclick={section === current ? onstay : undefined}
        >
          <Icon name={sectionIcons[section]} />
          <span class="visually-hidden-when-narrow">{texts[section].name}</span>
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  /* Part of the page instead of on top of it, so at the end of the page it covers nothing */
  nav {
    position: sticky;
    bottom: var(--page-margin-block);
    width: fit-content;
    margin: var(--page-margin-block) auto;
    background-color: var(--color-paper);
    border: var(--border-on-top);
    border-radius: var(--radius-round);
  }

  ul {
    display: flex;
    gap: var(--space-1);
    padding: calc(var(--dock-padding) - 1px);
  }

  /* Without the line height of text around the link */
  li {
    display: flex;
  }

  .control {
    padding-inline: var(--space-4);
    white-space: nowrap;
  }

  @media (width < 48rem) {
    .control {
      padding-inline: var(--control-padding);
    }
  }

  /* Icons that grew along with the text are large enough without room beside them */
  @media (width < calc(9rem + 152px)) {
    nav {
      --control-padding: 2px;
    }
  }

  @media (height < 25rem) {
    nav {
      position: static;
    }
  }
</style>
