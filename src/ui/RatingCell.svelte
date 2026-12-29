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
    --arrow-size: 0.625rem;

    /* Browsers differ in the room that they keep for their own arrow, and the dash needs to fit */
    appearance: none;
    display: block;
    width: 100%;
    height: var(--control-size);
    padding: 0 calc(var(--arrow-size) + 1.5 * var(--space-1)) 0 var(--space-2);
    color: var(--color-text);
    font: inherit;
    font-size: var(--font-size-small);
    text-overflow: ellipsis;
    background-color: color-mix(
      in srgb,
      var(--color-rank-highest) var(--rank-share),
      var(--color-rank-lowest)
    );
    background-image: url('./styles/chevron-down.svg');
    background-repeat: no-repeat;
    background-position: right var(--space-1) center;
    background-size: var(--arrow-size);
    border: 1px solid var(--color-field-border);
    border-radius: var(--radius-button);
    /* Keeps what gets the focus clear of the headers that stay in place */
    scroll-margin: var(--matrix-header-height) var(--space-1) var(--space-1)
      var(--matrix-skill-width);
  }

  /* Only room for the dash. The words after it are for the open list and for screen readers. */
  .unrated {
    padding-inline-end: calc(100% - var(--space-2) - 0.75em);
    text-overflow: clip;
    background-color: var(--color-surface);
    border-style: dotted;
  }

  /* Above the explanation, which covers the last rows */
  select[aria-invalid='true'] {
    scroll-margin-block-end: var(--matrix-refusal-height);
    border-color: var(--color-error);
  }

  option {
    background-color: var(--color-surface);
  }
</style>
