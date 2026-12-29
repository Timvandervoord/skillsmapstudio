<script lang="ts">
  import type { GapSide, SkillOrder } from '../core/gap-analysis';
  import type { RankedLevel } from '../core/ranking';
  import type { Id } from '../core/schema';
  import type { GapEnd } from '../state/gap-choices.svelte';
  import type { Session } from '../state/session.svelte';
  import { describeEnd } from './describe-gap';
  import { formatLevel } from './describe-level';
  import { ignoreHeldEnter } from './single-press';
  import { getTexts } from './texts';

  interface Props {
    session: Session;
    sides: Record<GapEnd, GapSide>;
    roleNames: ReadonlyMap<Id, string>;
  }

  let { session, sides, roleNames }: Props = $props();

  const texts = $derived(getTexts().gapAnalysis);
  const choices = $derived(session.gapChoices);
  const orders: readonly SkillOrder[] = ['skills', 'gap'];
  const id = $props.id();

  const nameRole = (end: GapEnd) => roleNames.get(sides[end].roleId);
</script>

<h3 id="{id}-heading">{texts.table}</h3>
<p class="hint">{texts.hint}</p>

<div class="orders" role="group" aria-labelledby="{id}-order">
  <span id="{id}-order">{texts.order}</span>
  {#each orders as order (order)}
    <button
      class="control"
      type="button"
      aria-pressed={order === choices.order}
      onclick={() => (choices.order = order)}
    >
      {texts.orders[order]}
    </button>
  {/each}
</div>

<div class="box">
  <table aria-labelledby="{id}-heading">
    <colgroup>
      <col class="skill" />
      <col class="gap" />
      <col class="level" />
      <col class="level" />
      <col class="status" />
    </colgroup>
    <thead>
      <tr>
        <th scope="col">{texts.skill}</th>
        <th scope="col">{texts.gap}</th>
        {@render side('from')}
        {@render side('to')}
        <th scope="col">{texts.status}</th>
      </tr>
    </thead>
    <tbody>
      {#each choices.sortedSkills as { skill, from, to, gap, status } (skill.id)}
        <tr data-skill={skill.id}>
          <th scope="row">
            <button
              id="skill-{skill.id}"
              class="control item-name"
              type="button"
              aria-current={session.panel.skill?.id === skill.id ? 'true' : undefined}
              onkeydown={ignoreHeldEnter}
              onclick={() => session.panel.open(skill.id)}
            >
              {skill.name}
            </button>
          </th>
          <td class={{ large: status === 'gap', unrated: gap === null }}>
            {#if gap === null}
              <span aria-hidden="true">–</span>
              <span class="visually-hidden">{texts.unknownGap}</span>
            {:else}
              {gap}
            {/if}
          </td>
          {@render level(from)}
          {@render level(to)}
          <td class={{ unrated: status === 'unrated' }}>{texts.statuses[status]}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<!-- The kind of rating comes first, because a long name is cut off -->
{#snippet side(end: GapEnd)}
  <th scope="col">
    {describeEnd(end, sides[end].side, getTexts())}:
    <span class="name" title={nameRole(end)}>{nameRole(end)}</span>
  </th>
{/snippet}

{#snippet level(rated: RankedLevel | null)}
  <td class={{ unrated: !rated }}>{rated ? formatLevel(rated) : texts.unratedLevel}</td>
{/snippet}

<style>
  .hint {
    color: var(--color-text-secondary);
  }

  .orders {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    align-items: center;
  }

  .orders > span {
    margin-inline-end: var(--space-1);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-medium);
  }

  .box {
    /* What stays in place there does not cover anything outside the table */
    isolation: isolate;
    /* Keeps what is only for screen readers inside the box */
    position: relative;
    overflow-x: auto;
    border: 1px solid var(--color-divider);
    border-radius: var(--radius-island);
    container-type: inline-size;
  }

  table {
    --other-widths: calc(
      var(--gap-gap-width) + 2 * var(--gap-level-width) + var(--gap-status-width)
    );
    table-layout: fixed;
    width: 100%;
    border-spacing: 0;
    font-size: var(--font-size-small);
  }

  /* The skills get the room that is there. The levels share what remains after that. */
  .skill {
    width: clamp(var(--gap-skill-width), 100cqi - var(--other-widths), var(--matrix-skill-width));
  }

  .gap {
    width: var(--gap-gap-width);
  }

  .status {
    width: var(--gap-status-width);
  }

  /* Narrower than all columns together. The table then scrolls past the skills, and the edge runs
     through the second level, so that it is clear that there is more. */
  @container (width < 31rem) {
    table {
      width: 0;
    }

    .skill {
      width: var(--gap-skill-width);
    }

    .level {
      width: max(
        var(--gap-level-width) * 0.9,
        (100cqi - var(--gap-skill-width) - var(--gap-gap-width)) / 1.4
      );
    }
  }

  th,
  td {
    padding: var(--space-2);
    line-height: 1.3;
    text-align: start;
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  th {
    font-weight: var(--font-weight-semibold);
  }

  thead th {
    border-bottom: 1px solid var(--color-field-border);
  }

  th:first-child {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    background-color: var(--color-surface);
    border-inline-end: 1px solid var(--color-divider);
  }

  tbody tr:not(:last-child) > * {
    border-bottom: 1px solid var(--color-divider);
  }

  tbody th {
    padding: 0;
  }

  td {
    padding-block: calc((var(--control-size) - 1lh) / 2);
  }

  .large {
    font-weight: var(--font-weight-bold);
  }

  .unrated {
    color: var(--color-text-secondary);
    font-style: italic;
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    font-weight: var(--font-weight-medium);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  tbody .control {
    padding-block: calc((var(--control-size) - 1lh) / 2);
    line-height: 1.3;
    border-radius: 0;
    outline-offset: calc(-1 * var(--focus-offset));
  }
</style>
