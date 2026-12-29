<script lang="ts">
  import type { ImageType } from '../core/file-name';
  import type { Session } from '../state/session.svelte';
  import { describeGapChart } from './describe-chart';
  import { describeComparison, describeSide, nameRoles } from './describe-gap';
  import { drawChart } from './draw-chart';
  import Icon, { type IconName } from './Icon.svelte';
  import MenuButton from './MenuButton.svelte';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().exportMenu);
  const label = $derived(getTexts().actions.export);
  const map = $derived(session.document.map);

  type Item = 'profile' | 'gaps' | ImageType;
  const icons: Record<Item, IconName> = {
    profile: 'person-badge',
    gaps: 'file-earmark-text',
    png: 'pentagon-half',
    svg: 'pentagon-half',
  };
  const allItems: readonly Item[] = ['profile', 'gaps', 'png', 'svg'];
  const items = $derived(
    allItems.map((item) => ({ item, icon: icons[item], obstacle: findObstacle(item) })),
  );

  const isImage = (item: Item): item is ImageType => item === 'png' || item === 'svg';

  function findObstacle(item: Item) {
    return isImage(item) ? session.chartExport.obstacle : session.printing.findObstacle(item);
  }

  /** Tells what the user chose in the section that shows the same. */
  function describeChoice(item: Item): string[] {
    const { profile } = session.profileChoices;
    const { sides } = session.gapChoices;
    if (!map || !profile || !sides) return [];
    if (item !== 'profile') return describeComparison(map.roles, sides, getTexts());
    const roleName = nameRoles(map.roles).get(profile.role.id) ?? '';
    return [describeSide(roleName, profile.side, getTexts().matrix)];
  }

  /** Closes the menu first, so that the focus returns to its button afterwards. */
  function choose(item: Item, close: () => void): void {
    close();
    if (!isImage(item)) {
      session.printing.print(item);
      return;
    }
    const { sides, visibleSkills } = session.gapChoices;
    if (!map || !sides) return;
    const chart = drawChart(describeGapChart(map, sides, visibleSkills, getTexts()));
    void session.chartExport.saveFromMenu(chart, item);
  }
</script>

<MenuButton side="end" title={label} disabled={!map}>
  <Icon name="box-arrow-up" /><span class="visually-hidden-when-narrow">{label}</span>
  {#snippet menu(close)}
    <ul>
      {#each items as { item, icon, obstacle } (item)}
        <li>
          <button
            class="control"
            type="button"
            disabled={obstacle !== undefined}
            onclick={() => choose(item, close)}
          >
            <Icon name={icon} />
            <span class="text">
              <span class="name">{texts[item]}</span>
              <span class="details">
                {#each describeChoice(item) as line (line)}
                  <span>{line}</span>
                {/each}
                {#if obstacle}
                  <span class="obstacle">{texts.obstacles[obstacle]}</span>
                {/if}
              </span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/snippet}
</MenuButton>

<style>
  .control {
    align-items: flex-start;
    padding-block: var(--space-2);
    text-align: start;
    white-space: normal;
  }

  .text,
  .details,
  .details > span {
    display: block;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .details {
    color: var(--color-text-secondary);
    font-weight: var(--font-weight-normal);
  }

  /* Only the name looks disabled, because the reason has to stay readable */
  .control:disabled {
    opacity: 1;

    & > :global(svg),
    & .name {
      opacity: var(--opacity-disabled);
    }
  }

  .obstacle {
    color: var(--color-text);
  }
</style>
