<script lang="ts">
  import Logo from './Logo.svelte';
  import { getTexts } from './texts';
</script>

<p>
  <Logo />
  <span>{getTexts().madeBy} <strong>Mind the Skills Gap</strong></span>
</p>

<style>
  p {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    min-height: var(--brand-bar-height);
    padding-inline: var(--space-4);
    color: var(--color-paper);
    line-height: 1.2;
    background-color: var(--color-ink);
    border-radius: var(--radius-round);
  }
</style>
