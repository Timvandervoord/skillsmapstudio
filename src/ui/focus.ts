import { tick } from 'svelte';
import type { RankedLevel } from '../core/ranking';
import type { RatingSide } from '../core/role-operations';
import type { Id, Role, Skill } from '../core/schema';
import { findAfterRemoval } from '../state/skill-list';

/** Waits until the page shows the latest change, and focuses the first of these elements that exists. */
export async function focusFirst(...elementIds: string[]): Promise<void> {
  await tick();
  const target = elementIds.map((id) => document.getElementById(id)).find((element) => element);
  // Something always has to have the focus, or the keyboard starts at the top of the page again.
  (target ?? document.querySelector('main'))?.focus();
}

/** Moves the focus to the part in the dock that is open now. */
export function focusDock(): void {
  document.querySelector<HTMLElement>('nav [aria-current="page"]')?.focus();
}

/** The element that stands for an item in a list, which is always there. */
const itemElements = {
  skill: (id: Id) => `skill-${id}`,
  level: (id: Id) => `name-${id}`,
  role: (id: Id) => `role-name-${id}`,
};

const ratingPrefix = 'rating-';

/** The element of one cell of the matrix. */
export function getRatingElementId(skillId: Id, roleId: Id, side: RatingSide): string {
  return `${ratingPrefix}${side}-${skillId}-${roleId}`;
}

/**
 * Moves the focus from a skill that is gone to where the user continues.
 *
 * @param remaining the skills without that one
 * @param position where it was
 */
export function focusAfterSkill(remaining: readonly Skill[], position: number): Promise<void> {
  const next = findAfterRemoval(remaining, position);
  return focusFirst(...(next ? [itemElements.skill(next.id)] : []), 'new-skill');
}

/**
 * Moves the focus from a level that is gone to where the user continues.
 *
 * @param remaining the levels without that one, from high to low
 * @param position where it was
 */
export function focusAfterLevel(
  remaining: readonly RankedLevel[],
  position: number,
): Promise<void> {
  const next = findAfterRemoval(remaining, position);
  return focusFirst(...(next ? [itemElements.level(next.level.id)] : []), 'new-level');
}

/**
 * Moves the focus from a role that is gone to where the user continues.
 *
 * @param remaining the roles without that one
 * @param position where it was
 * @param lost what had the focus. After a cell of the matrix, the user continues in the same row.
 */
export function focusAfterRole(
  remaining: readonly Role[],
  position: number,
  lost?: { elementId: string; itemId: Id },
): Promise<void> {
  const next = findAfterRemoval(remaining, position);
  const candidates = next ? [itemElements.role(next.id)] : [];
  if (next && lost?.elementId.startsWith(ratingPrefix)) {
    candidates.unshift(lost.elementId.replace(lost.itemId, next.id));
  }
  // The list of roles can be folded away.
  return focusFirst(...candidates, 'new-role', 'roles-toggle');
}

/**
 * Keeps the focus in a list while undo and redo change it. Call the function that this gives with the
 * ids in the list, before the page shows them.
 *
 * @param kind what is in the list. The elements of an item have its id in `data-skill`, `data-level`
 *   or `data-role`.
 * @param focusAfter moves the focus when the item that had it is gone from this position
 */
export function createFocusKeeper(
  kind: keyof typeof itemElements,
  focusAfter: (position: number, lost: { elementId: string; itemId: Id }) => void,
): (itemIds: readonly Id[]) => void {
  const attribute = `data-${kind}`;
  let known: readonly Id[] = [];
  return (itemIds) => {
    const focused = document.activeElement;
    const id = focused?.closest(`[${attribute}]`)?.getAttribute(attribute);
    const position = known.findIndex((knownId) => knownId === id);
    const wasThere = known[position];
    known = itemIds;
    if (wasThere === undefined) return;
    const newPosition = itemIds.indexOf(wasThere);
    if (newPosition === -1) {
      focusAfter(position, { elementId: focused?.id ?? '', itemId: wasThere });
    }
    // In the same place, a part of the item can still disappear, but the panel handles that itself.
    else if (newPosition !== position && focused instanceof HTMLElement) {
      void restoreFocus(focused, itemElements[kind](wasThere));
    }
  };
}

/**
 * Keeps the focus in a part of the page that can be sorted differently, or disappear, after a change.
 * When a button of a skill disappears, the name of that skill gets the focus if it is still there. Call
 * this before the page shows the change.
 */
export async function keepFocus(part: HTMLElement | undefined): Promise<void> {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement) || !part?.contains(focused)) return;
  const skillId = focused.closest('[data-skill]')?.getAttribute('data-skill');
  await restoreFocus(focused, ...(skillId ? [itemElements.skill(skillId)] : []));
}

/**
 * Moving an element in the page can take away its focus. A field that closes when that happens is
 * gone, and then the item itself gets the focus.
 */
async function restoreFocus(element: HTMLElement, ...itemElementIds: string[]): Promise<void> {
  await tick();
  if (document.activeElement !== document.body) return;
  if (element.isConnected) element.focus();
  else await focusFirst(...itemElementIds);
}
