<script lang="ts">
  import type { Session } from '../state/session.svelte';
  import Icon from './Icon.svelte';
  import RatingMatrix from './RatingMatrix.svelte';
  import RolesPart from './RolesPart.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().matrix);
  // Separately, so that the matrix only looks at the part that changed.
  const levels = $derived(session.document.map?.levels ?? []);
  const skills = $derived(session.document.map?.skills ?? []);
  const roles = $derived(session.document.map?.roles ?? []);
</script>

<!-- Before the matrix, because that has many cells to pass with the keyboard -->
<RolesPart {session} {roles} />

{#if skills.length > 0 && roles.length > 0}
  <RatingMatrix {session} {levels} {skills} {roles} />
{:else}
  <div class="empty">
    <Icon name={sectionIcons.mapping} large />
    {#if skills.length === 0}
      <p>{texts.needsSkills} <a href="#skills">{texts.goToSkills}</a>.</p>
    {/if}
    {#if roles.length === 0}
      <p>{texts.needsRoles}</p>
    {/if}
  </div>
{/if}

<style>
  /* The field to add the first role stays close */
  .empty {
    flex: none;
  }

  a {
    color: var(--color-accent-hover);
  }
</style>
