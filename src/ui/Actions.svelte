<script lang="ts">
  import Icon from './Icon.svelte';
  import { getTexts } from './texts';

  const texts = $derived(getTexts().actions);
</script>

<div class="island" role="group" aria-label={texts.label}>
  <button class="control" type="button" title={texts.undo} aria-label={texts.undo} disabled>
    <Icon name="arrow-counterclockwise" />
  </button>
  <button class="control" type="button" title={texts.redo} aria-label={texts.redo} disabled>
    <Icon name="arrow-clockwise" />
  </button>
  <span class="divider"></span>
  <button class="control" type="button" title={texts.save} disabled>
    <Icon name="floppy" /><span class="visually-hidden-when-narrow">{texts.save}</span>
  </button>
  <button class="control" type="button" title={texts.export} disabled>
    <Icon name="box-arrow-up" /><span class="visually-hidden-when-narrow">{texts.export}</span>
  </button>
  <button class="control" type="button" title={texts.help} disabled>
    <Icon name="question-circle" /><span class="visually-hidden-when-narrow">{texts.help}</span>
  </button>
</div>

<style>
  .island {
    display: flex;
    align-items: center;
    padding: calc(var(--island-padding) - 1px);
  }

  .divider {
    align-self: stretch;
    margin: var(--space-2) var(--space-1);
    border-inline-start: 1px solid var(--color-divider);
  }

  @media (width < 48rem) {
    .divider {
      display: none;
    }
  }
</style>
