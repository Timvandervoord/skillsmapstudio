import { tick } from 'svelte';
import type { RankedLevel } from '../core/ranking';
import type { Id, Skill } from '../core/schema';
import { findAfterRemoval } from '../state/skill-list';

/** Waits until the page shows the latest change, and focuses the first of these elements that exists. */
export async function focusFirst(...elementIds: string[]): Promise<void> {
  await tick();
  const target = elementIds.map((id) => document.getElementById(id)).find((element) => element);
  // Something always has to have the focus, or the keyboard starts at the top of the page again.
  (target ?? document.querySelector('main'))?.focus();
}

/** The element that stands for an item in a list, which is always there. */
const itemElements = {
  skill: (id: Id) => `skill-${id}`,
  level: (id: Id) => `name-${id}`,
};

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
 * Keeps the focus in a list while undo and redo change it. Call the function that this gives with the
 * ids in the list, before the page shows them.
 *
 * @param kind what is in the list. The elements of an item have its id in `data-skill` or `data-level`.
 * @param focusAfter moves the focus when the item that had it is gone from this position
 */
export function createFocusKeeper(
  kind: keyof typeof itemElements,
  focusAfter: (position: number) => void,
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
    if (newPosition === -1) focusAfter(position);
    // In the same place, a part of the item can still disappear, but the panel handles that itself.
    else if (newPosition !== position && focused instanceof HTMLElement) {
      void restoreFocus(focused, itemElements[kind](wasThere));
    }
  };
}

/**
 * Moving an element in the page can take away its focus. A field that closes when that happens is
 * gone, and then the item itself gets the focus.
 */
async function restoreFocus(element: HTMLElement, itemElementId: string): Promise<void> {
  await tick();
  if (document.activeElement !== document.body) return;
  if (element.isConnected) element.focus();
  else await focusFirst(itemElementId);
}
