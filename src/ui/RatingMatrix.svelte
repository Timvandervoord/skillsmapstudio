<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { rankLevels } from '../core/ranking';
  import { clearRating, type RatingPlace, setRating } from '../core/role-operations';
  import type { Level, Role, Skill } from '../core/schema';
  import { listSides, ratingViews } from '../state/rating-view';
  import type { Session } from '../state/session.svelte';
  import { listRatingOptions } from './describe-rating';
  import { describeRefusal } from './describe-refusal';
  import { Feedback } from './feedback.svelte';
  import { focusDock } from './focus';
  import RatingCell from './RatingCell.svelte';
  import Refusal from './Refusal.svelte';
  import { ignoreHeldEnter } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    levels: Level[];
    skills: readonly Skill[];
    roles: readonly Role[];
  }

  let { session, levels, skills, roles }: Props = $props();

  const texts = $derived(getTexts().matrix);
  const ranking = $derived(rankLevels({ levels }));
  const options = $derived(listRatingOptions(levels, texts));

  const view = $derived(session.ratingView);
  const sides = $derived(listSides(view));

  const feedback = untrack(() => new Feedback<never>(session));
  const refusalId = $props.id();
  /** The latest cell with a refusal. */
  let refusedPlace = $state.raw<RatingPlace>();
  const refusal = $derived(feedback.findRefusal(refusalId));

  function isRefused(skill: Skill, role: Role, side: RatingPlace['side']): boolean {
    if (!refusal || !refusedPlace) return false;
    const { skillId, roleId } = refusedPlace;
    return skill.id === skillId && role.id === roleId && side === refusedPlace.side;
  }

  async function rate(
    place: RatingPlace,
    levelId: string,
    select: HTMLSelectElement,
  ): Promise<void> {
    feedback.clear();
    const result = session.document.change((map) =>
      levelId === '' ? clearRating(map, place) : setRating(map, place, levelId),
    );
    if (result.ok) return;
    const role = roles.find(({ id }) => id === place.roleId);
    select.value = role?.ratings[place.side][place.skillId] ?? '';
    refusedPlace = place;
    feedback.refuse(refusalId, result.error);
    await tick();
    showWhole(select);
  }

  function showWhole(element: HTMLElement): void {
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** What had the focus when the user went to another window. The browser gives it back later. */
  let left: Element | null = null;

  /**
   * The browser itself does not scroll to what is partly in view, so a part would stay behind the
   * headers. Not after a click, because the cell would move away from the open list.
   */
  function handleFocus({ target }: FocusEvent): void {
    const isReturning = target === left;
    left = null;
    // The user can have scrolled since then.
    if (isReturning) return;
    if (target instanceof HTMLElement && target.matches(':focus-visible')) showWhole(target);
  }
</script>

<svelte:window onblur={() => (left = document.activeElement)} />

<p class="intro">{texts.intro}</p>

<div class="views" role="group" aria-label={texts.show}>
  {#each ratingViews as option (option)}
    <button
      class="control"
      type="button"
      aria-pressed={option === view}
      onclick={() => (session.ratingView = option)}
    >
      {texts.views[option]}
    </button>
  {/each}
</div>

<!-- Every cell is a stop for the Tab key. Not a link, because the address chooses the part. -->
<div class="skip">
  <button class="button" type="button" onclick={focusDock}>{texts.skip}</button>
</div>

<div class="matrix" onfocusin={handleFocus}>
  <table class={{ both: view === 'both' }} aria-label={texts.label}>
    <colgroup><col class="skills" /></colgroup>
    {#each roles as role (role.id)}
      <colgroup>
        {#each sides as side (side)}<col />{/each}
      </colgroup>
    {/each}
    <thead>
      <tr>
        <th class="corner" scope="col" rowspan="2">{texts.skill}</th>
        {#each roles as role (role.id)}
          <th class="role" scope="colgroup" colspan={sides.length} title={role.name}>
            <span class="name">{role.name}</span>
          </th>
        {/each}
      </tr>
      <tr>
        {#each roles as role (role.id)}
          {#each sides as side, position (side)}
            <th class={['side', { first: position === 0 }]} scope="col">{texts.sides[side]}</th>
          {/each}
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each skills as skill (skill.id)}
        <tr data-skill={skill.id}>
          <th scope="row">
            <button
              id="skill-{skill.id}"
              class="control item-name"
              type="button"
              title={skill.name}
              aria-current={session.panel.skill?.id === skill.id ? 'true' : undefined}
              onkeydown={ignoreHeldEnter}
              onclick={() => session.panel.open(skill.id)}
            >
              <span class="name">{skill.name}</span>
            </button>
          </th>
          {#each roles as role (role.id)}
            {#each sides as side, position (side)}
              <td class={{ first: position === 0 }}>
                <RatingCell
                  {skill}
                  {role}
                  {side}
                  {ranking}
                  {options}
                  refusalId={isRefused(skill, role, side) ? refusalId : undefined}
                  onchoose={(levelId, select) =>
                    void rate({ skillId: skill.id, roleId: role.id, side }, levelId, select)}
                />
              </td>
            {/each}
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <div class="refusal">
    <Refusal id={refusalId} text={refusal && describeRefusal(refusal, 'role', getTexts())} />
  </div>
</div>

<style>
  .intro {
    max-width: var(--text-width);
    margin-top: var(--space-4);
    color: var(--color-ink-muted);
  }

  .views {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-block: var(--space-4) var(--space-2);
  }

  /* Lies on top of the matrix, so that nothing moves when it appears */
  .skip {
    position: relative;
    z-index: 1;
  }

  .skip > .button {
    position: absolute;
  }

  .skip > .button:not(:focus) {
    width: 1px;
    height: 1px;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }

  /* Scrolls by itself, because the headers can only stay in place within what scrolls. At the end of
     the page it lies between the islands and the dock, so the page does not hide the headers. With
     strongly enlarged text on a phone it can be a bit different, because the islands and the dock
     are then higher than their variables say, or scroll along. */
  .matrix {
    /* Three lines for the name of a role, and one for current or desired */
    --matrix-header-height: calc(4 * 1.3 * var(--font-size-normal) + 4 * var(--space-2));
    --matrix-refusal-height: 10rem;

    /* What sticks here stays below the explanations of the roles. */
    isolation: isolate;
    width: fit-content;
    max-width: 100%;
    max-height: calc(var(--panel-height) - var(--sheet-padding));
    overflow: auto;
    border: 1px solid var(--color-track);
    border-radius: var(--radius-block);
  }

  /* The islands scroll along with the page here, so there is more room above the matrix. */
  @media (height < 25rem) {
    .matrix {
      max-height: calc(
        100dvh - var(--dock-height) - 3 * var(--page-margin-block) - var(--sheet-padding)
      );
    }
  }

  /* The columns decide the width, not the content, so that a change does not move anything */
  table {
    table-layout: fixed;
    width: 0;
    border-spacing: 0;
  }

  col {
    width: var(--matrix-cell-width);
  }

  .skills {
    width: var(--matrix-skill-width);
  }

  thead {
    position: sticky;
    top: 0;
    z-index: 2;
  }

  th {
    font-weight: var(--font-weight-medium);
    line-height: 1.3;
    letter-spacing: var(--letter-spacing-heading);
    text-align: start;
    background-color: var(--color-paper);
  }

  .corner,
  .role,
  .side {
    /* In line with the text in the cells, which have room around them */
    padding: var(--space-2) calc(var(--space-3) + 3px);
  }

  .corner {
    padding-inline-start: calc(var(--item-name-padding) + 3px);
  }

  .corner,
  tbody th {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    border-inline-end: 1px solid var(--color-field-border);
  }

  .corner {
    vertical-align: bottom;
  }

  .corner,
  .side {
    border-bottom: 1px solid var(--color-field-border);
  }

  .role {
    font-weight: var(--font-weight-bold);
    vertical-align: bottom;
  }

  .side {
    padding-top: 0;
    color: var(--color-ink-muted);
  }

  .role + .role,
  .first:not(:nth-child(2)) {
    border-inline-start: 1px solid var(--color-track);
  }

  td,
  tbody th {
    border-bottom: 1px solid var(--color-track);
  }

  tbody tr:last-child > * {
    border-bottom: 0;
  }

  td,
  tbody th {
    padding: 3px;
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  /* Stays next to the skills as long as a part of its columns is in view */
  .role > .name {
    position: sticky;
    inset-inline-start: calc(var(--matrix-skill-width) + var(--space-3) + 3px);
    width: fit-content;
  }

  tbody .control {
    min-height: var(--row-size);
    line-height: 1.2;
    outline-offset: var(--focus-offset-inside);
    scroll-margin-block-start: var(--matrix-header-height);
  }

  /* Paper does not scroll. The browser makes a wide matrix a little smaller, but with many roles it
     still does not fit. */
  @media print {
    .matrix {
      max-width: none;
      max-height: none;
      overflow: visible;
    }

    thead {
      position: static;
    }

    tbody tr {
      break-inside: avoid;
    }
  }

  /* Always in view, and never next to a cell where it would be cut off */
  .refusal {
    position: sticky;
    inset-block-end: 0;
    inset-inline-start: 0;
    z-index: 3;
    width: fit-content;
  }
</style>
