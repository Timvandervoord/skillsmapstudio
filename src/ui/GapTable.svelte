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
          <td><span class={['label', status]}>{texts.statuses[status]}</span></td>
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
    color: var(--color-ink-muted);
  }

  .orders {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    align-items: center;
  }

  .orders > span {
    margin-inline-end: var(--space-1);
    font-weight: var(--font-weight-medium);
  }

  .box {
    /* What stays in place there does not cover anything outside the table */
    isolation: isolate;
    /* Keeps what is only for screen readers inside the box */
    position: relative;
    overflow-x: auto;
    container-type: inline-size;
  }

  table {
    --level-width: var(--gap-level-width);
    --other-widths: calc(var(--gap-gap-width) + 2 * var(--level-width) + var(--gap-status-width));
    table-layout: fixed;
    width: 100%;
    hyphens: auto;
    border-spacing: 0 var(--space-1);
  }

  /* The skills get the room that is there. The levels share what remains after that. */
  .skill {
    width: clamp(var(--gap-skill-width), 100cqi - var(--other-widths), var(--matrix-skill-width));
  }

  col.gap {
    width: var(--gap-gap-width);
  }

  col.status {
    width: var(--gap-status-width);
  }

  /* All columns fit with this width too, which keeps a name such as "2 Basic skills" on one line */
  @container (width >= 38.75rem) {
    table {
      --level-width: var(--gap-level-width-wide);
    }
  }

  /* Narrower than all columns together. The table then scrolls past the skills, and the edge runs
     through the second level, so that it is clear that there is more. */
  @container (width < 36.75rem) {
    table {
      width: 0;
    }

    .skill {
      width: max(var(--gap-skill-width), 32cqi);
    }

    .level {
      width: max(var(--gap-level-width), (68cqi - var(--gap-gap-width)) / 1.4);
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
    font-weight: var(--font-weight-medium);
  }

  thead th {
    vertical-align: bottom;
  }

  thead th:first-child {
    padding-inline-start: var(--space-3);
  }

  /* White, so that nothing shows in its round corners when the rest goes below it */
  th:first-child {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    background-color: var(--color-paper);
  }

  tbody th {
    height: var(--control-size);
    padding: 0;
  }

  tbody th::before {
    position: absolute;
    inset: 0;
    z-index: -1;
    background-color: var(--color-platform);
    border-start-start-radius: var(--radius-block);
    border-end-start-radius: var(--radius-block);
    content: '';
  }

  td {
    padding-block: calc((var(--control-size) - 1lh) / 2);
    background-color: var(--color-platform);
  }

  td:last-child {
    padding-block: calc((var(--control-size) - 1lh) / 2 - var(--space-1));
    border-start-end-radius: var(--radius-block);
    border-end-end-radius: var(--radius-block);
  }

  .label {
    display: inline-block;
    padding: calc(var(--space-1) - 1px) var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--radius-block);
  }

  .label.gap {
    background-color: var(--color-work);
  }

  .label.met {
    color: var(--color-paper);
    background-color: var(--color-ink);
  }

  .label.surplus {
    background-color: var(--color-chosen);
  }

  .label.unrated {
    border: 1px dotted var(--color-field-border);
  }

  .large {
    font-weight: var(--font-weight-bold);
  }

  td.unrated {
    color: var(--color-ink-muted);
    font-style: italic;
  }

  .name {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  tbody .control {
    padding-inline: var(--space-3) var(--space-2);
    align-items: start;
    height: 100%;
    padding-block: calc((var(--control-size) - 1lh) / 2);
    line-height: 1.3;
    outline-offset: var(--focus-offset-inside);
  }

  /* The row itself already has the colour of a hover */
  tbody .control:hover:not([aria-current]) {
    background-color: var(--color-paper);
  }
</style>
