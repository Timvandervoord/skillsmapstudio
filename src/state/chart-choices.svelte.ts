import { maximumAxesWithHorizontalNames, minimumAxes } from '../core/radar-chart';
import type { Id, Skill } from '../core/schema';
import type { OpenDocument } from './open-document.svelte';

/**
 * Which skills the user leaves out of the chart. The gap analysis and the profile share this. Never
 * part of the document. It keeps what is hidden, not what is visible, so that a new skill is in the
 * chart.
 */
export class ChartChoices {
  /** Can contain skills that do not exist any more, which may come back with undo. */
  #hiddenSkillIds = $state.raw<readonly Id[]>([]);
  readonly #document: OpenDocument;

  readonly #skillIds = $derived.by(() => this.#document.map?.skills.map(({ id }) => id) ?? []);
  readonly #visibleCount = $derived.by(
    () => this.#skillIds.filter((id) => this.isVisible(id)).length,
  );

  constructor(document: OpenDocument) {
    this.#document = document;
  }

  /** Whether the visible skills can form a chart, and if not, whether the user can change that. */
  get status(): 'ready' | 'too-few-skills' | 'too-many-hidden' {
    if (this.#visibleCount >= minimumAxes) return 'ready';
    return this.#skillIds.length < minimumAxes ? 'too-few-skills' : 'too-many-hidden';
  }

  /** Whether the chart is easier to read with fewer skills. */
  get isCrowded(): boolean {
    return this.#visibleCount > maximumAxesWithHorizontalNames;
  }

  isVisible(skillId: Id): boolean {
    return !this.#hiddenSkillIds.includes(skillId);
  }

  /** Leaves out what belongs to a hidden skill. */
  listVisible<Item extends { skill: Skill }>(items: readonly Item[]): Item[] {
    return items.filter(({ skill }) => this.isVisible(skill.id));
  }

  setVisible(skillId: Id, isVisible: boolean): void {
    const others = this.#hiddenSkillIds.filter((id) => id !== skillId);
    this.#hiddenSkillIds = isVisible ? others : [...others, skillId];
  }

  showAll(): void {
    this.#hiddenSkillIds = [];
  }

  hideAll(): void {
    const newlyHidden = this.#skillIds.filter((id) => this.isVisible(id));
    this.#hiddenSkillIds = [...this.#hiddenSkillIds, ...newlyHidden];
  }
}
