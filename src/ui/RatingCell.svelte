<script lang="ts">
  import { findRatedLevel, type LevelRanking } from '../core/ranking';
  import type { RatingSide } from '../core/role-operations';
  import type { Role, Skill } from '../core/schema';
  import { getRankShare } from '../state/rating-view';
  import { formatLevel, type Option } from './describe-level';
  import { nameRating } from './describe-rating';
  import { getRatingElementId } from './focus';
  import { getTexts } from './texts';

  interface Props {
    skill: Skill;
    role: Role;
    side: RatingSide;
    ranking: LevelRanking;
    options: readonly Option[];
    /** The element that explains why the latest choice was refused, if it was. */
    refusalId: string | undefined;
    /** Gives the empty value for not rated. */
    onchoose: (levelId: string, select: HTMLSelectElement) => void;
  }

  let { skill, role, side, ranking, options, refusalId, onchoose }: Props = $props();

  const texts = $derived(getTexts().matrix);
  const rated = $derived(findRatedLevel(ranking, { role, side }, skill));
</script>

<!-- The tooltip shows a name that is cut off. Not on the list itself, because screen readers would then
  read the choice twice: as its value and as its description. -->
<div role="presentation" title={rated ? formatLevel(rated) : texts.unrated}>
  <select
    id={getRatingElementId(skill.id, role.id, side)}
    class={{ unrated: !rated }}
    style:--rank-share={rated ? `${getRankShare(rated.rank, ranking.size) * 100}%` : undefined}
    data-role={role.id}
    aria-label={nameRating({ skill: skill.name, role: role.name, side }, texts)}
    aria-invalid={refusalId ? 'true' : undefined}
    aria-describedby={refusalId}
    value={rated?.level.id ?? ''}
    onchange={({ currentTarget }) => onchoose(currentTarget.value, currentTarget)}
  >
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</div>

<style>
  select {
    /* Smaller than elsewhere, because the dash needs to fit too */
    --arrow-size: 0.625rem;
    --arrow-margin: var(--space-3);
    --border-width: 1px;

    display: block;
    width: 100%;
    height: var(--row-size);
    padding: 0 calc(var(--arrow-size) + var(--arrow-margin) + var(--space-1)) 0
      calc(var(--space-3) + 1px - var(--border-width));
    color: var(--color-ink);
    font: inherit;
    background-color: color-mix(
      in srgb,
      var(--color-chosen) var(--rank-share),
      var(--color-platform)
    );
    border: var(--border-width) solid var(--color-field-border);
    border-radius: var(--radius-round);
    outline-offset: var(--focus-offset-inside);
    /* Keeps what gets the focus clear of the headers that stay in place */
    scroll-margin: var(--matrix-header-height) var(--space-1) var(--space-1)
      var(--matrix-skill-width);
  }

  @media (width < 48rem) {
    select {
      --arrow-margin: var(--space-2);
    }
  }

  /* Only room for the dash. The words after it are for the open list and for screen readers. */
  .unrated {
    padding-inline-end: calc(100% - var(--space-3) - 0.75em);
    text-overflow: clip;
    background-color: var(--color-paper);
    border-style: dotted;
  }

  /* The browser's own arrow keeps its room here, which would leave none for the dash */
  @media (forced-colors: active) {
    .unrated {
      padding-inline-end: 0;
      text-overflow: ellipsis;
    }
  }

  /* Above the explanation, which covers the last rows */
  select[aria-invalid='true'] {
    scroll-margin-block-end: var(--matrix-refusal-height);
    --border-width: var(--error-border-width);
    border-color: var(--color-error);
  }

  option {
    background-color: var(--color-paper);
  }
</style>
