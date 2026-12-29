import {
  analyseGap,
  chooseSides,
  type GapResult,
  type GapSide,
  type SkillGap,
  type SkillOrder,
  sortSkillGaps,
} from '../core/gap-analysis';
import { maximumAxesWithHorizontalNames, minimumAxes } from '../core/radar-chart';
import type { RatingSide } from '../core/role-operations';
import type { Id } from '../core/schema';
import type { DocumentChange, OpenDocument } from './open-document.svelte';

/** Which of the two sides of a comparison. */
export type GapEnd = 'from' | 'to';

/** Without a kind of rating, the standard one applies. */
type ChosenSide = Pick<GapSide, 'roleId'> & Partial<GapSide>;

/** What the user chooses in the gap analysis, and what follows from it. Never part of the document. */
export class GapChoices {
  /** The order of the table. The chart always has the order of the mapping. */
  order = $state<SkillOrder>('skills');
  /** Absent until the user chooses something. */
  #chosen = $state.raw<Record<GapEnd, ChosenSide>>();
  /** Can contain skills that do not exist any more, which may come back with undo. */
  #hiddenSkillIds = $state.raw<readonly Id[]>([]);
  readonly #document: OpenDocument;

  readonly #sides = $derived.by(() => this.#findSides());
  readonly #result = $derived.by(() => {
    const { map } = this.#document;
    return map && this.#sides && analyseGap(map, this.#sides.from, this.#sides.to);
  });
  readonly #skills = $derived.by(() => (this.#result?.ok ? this.#result.analysis.skills : []));
  readonly #sortedSkills = $derived.by(() => sortSkillGaps(this.#skills, this.order));
  readonly #visibleSkills = $derived.by(() =>
    this.#skills.filter(({ skill }) => this.isVisible(skill.id)),
  );

  constructor(document: OpenDocument) {
    this.#document = document;
  }

  /** What is compared, or nothing when there are no roles. */
  get sides(): Record<GapEnd, GapSide> | undefined {
    return this.#sides;
  }

  get result(): GapResult | undefined {
    return this.#result;
  }

  /** Every skill, for the table. Empty when there is no analysis. */
  get sortedSkills(): readonly SkillGap[] {
    return this.#sortedSkills;
  }

  /** The skills in the chart. Empty when there is no analysis. */
  get visibleSkills(): readonly SkillGap[] {
    return this.#visibleSkills;
  }

  /** Whether the visible skills can form a chart, and if not, whether the user can change that. */
  get chartStatus(): 'ready' | 'too-few-skills' | 'too-many-hidden' {
    if (this.#visibleSkills.length >= minimumAxes) return 'ready';
    return this.#skills.length < minimumAxes ? 'too-few-skills' : 'too-many-hidden';
  }

  /** Whether the chart is easier to read with less skills. */
  get isCrowded(): boolean {
    return this.#visibleSkills.length > maximumAxesWithHorizontalNames;
  }

  #findSides(): Record<GapEnd, GapSide> | undefined {
    const { map } = this.#document;
    const firstRole = map?.roles[0];
    if (!map || !firstRole) return undefined;
    const standardRole = { roleId: firstRole.id };
    const { from, to } = this.#chosen ?? { from: standardRole, to: standardRole };
    const standard = chooseSides(map, from.roleId, to.roleId);
    return { from: { ...standard.from, ...from }, to: { ...standard.to, ...to } };
  }

  /**
   * Another role also brings back the standard kinds of rating, on both sides.
   *
   * @throws when the role does not exist
   */
  chooseRole(end: GapEnd, roleId: Id): void {
    const sides = this.#sides;
    if (!sides || !this.#hasRole(roleId)) throw new Error('The mapping does not have this role');
    if (sides[end].roleId === roleId) return;
    const { from, to } = sides;
    this.#chosen = { from: { roleId: from.roleId }, to: { roleId: to.roleId }, [end]: { roleId } };
  }

  /** @throws when there are no roles */
  chooseKind(end: GapEnd, side: RatingSide): void {
    const sides = this.#sides;
    if (!sides) throw new Error('There are no roles to compare');
    const { from, to } = this.#chosen ?? {
      from: { roleId: sides.from.roleId },
      to: { roleId: sides.to.roleId },
    };
    this.#chosen = { from, to, [end]: { roleId: sides[end].roleId, side } };
  }

  isVisible(skillId: Id): boolean {
    return !this.#hiddenSkillIds.includes(skillId);
  }

  setVisible(skillId: Id, isVisible: boolean): void {
    const others = this.#hiddenSkillIds.filter((id) => id !== skillId);
    this.#hiddenSkillIds = isVisible ? others : [...others, skillId];
  }

  showAll(): void {
    this.#hiddenSkillIds = [];
  }

  hideAll(): void {
    const skillIds = this.#document.map?.skills.map(({ id }) => id) ?? [];
    const newlyHidden = skillIds.filter((id) => this.isVisible(id));
    this.#hiddenSkillIds = [...this.#hiddenSkillIds, ...newlyHidden];
  }

  /**
   * Call this after every change of the document. When a chosen role is gone, the first role takes
   * its place with the standard kinds of rating, and undo does not bring back the choice.
   */
  follow(change: DocumentChange): void {
    if (change === 'replaced') {
      this.order = 'skills';
      this.#chosen = undefined;
      this.showAll();
      return;
    }
    if (!this.#chosen) return;
    const { from, to } = this.#chosen;
    if (this.#hasRole(from.roleId) && this.#hasRole(to.roleId)) return;
    const firstRole = this.#document.map?.roles[0];
    const keepRole = ({ roleId }: ChosenSide, standardId: Id) => ({
      roleId: this.#hasRole(roleId) ? roleId : standardId,
    });
    this.#chosen = firstRole && {
      from: keepRole(from, firstRole.id),
      to: keepRole(to, firstRole.id),
    };
  }

  #hasRole(roleId: Id): boolean {
    return this.#document.map?.roles.some(({ id }) => id === roleId) ?? false;
  }
}
