import type { GapSide } from '../core/gap-analysis';
import { type AxisRatings, listProfileRatings } from '../core/radar-chart';
import type { RatingSide } from '../core/role-operations';
import type { Id } from '../core/schema';
import { buildProfile, type SkillsProfile } from '../core/skills-profile';
import type { ChartChoices } from './chart-choices.svelte';
import type { DocumentChange, OpenDocument } from './open-document.svelte';

/** What the user chooses for the profile, and what follows from it. Never part of the document. */
export class ProfileChoices {
  /** Absent until the user chooses something. */
  #chosen = $state.raw<GapSide>();
  readonly #document: OpenDocument;
  readonly #chart: ChartChoices;

  readonly #profile = $derived.by(() => {
    const { map } = this.#document;
    const roleId = this.#chosen?.roleId ?? map?.roles[0]?.id;
    if (!map || roleId === undefined) return undefined;
    return buildProfile(map, roleId, this.#chosen?.side);
  });
  readonly #visibleSkills = $derived.by(() =>
    this.#profile ? this.#chart.listVisible(listProfileRatings(this.#profile)) : [],
  );

  constructor(document: OpenDocument, chart: ChartChoices) {
    this.#document = document;
    this.#chart = chart;
  }

  /** Has the role and the kind of rating, and every skill. Absent when there are no roles. */
  get profile(): SkillsProfile | undefined {
    return this.#profile;
  }

  /**
   * The skills in the chart, on the side that belongs to the kind of rating. Empty when there are no
   * roles.
   */
  get visibleSkills(): readonly AxisRatings[] {
    return this.#visibleSkills;
  }

  /**
   * Keeps the kind of rating.
   *
   * @throws when the role does not exist
   */
  chooseRole(roleId: Id): void {
    const profile = this.#profile;
    if (!profile || !this.#hasRole(roleId)) throw new Error('The mapping does not have this role');
    this.#chosen = { roleId, side: profile.side };
  }

  /** @throws when there are no roles */
  chooseKind(side: RatingSide): void {
    const profile = this.#profile;
    if (!profile) throw new Error('There are no roles to show');
    this.#chosen = { roleId: profile.role.id, side };
  }

  /**
   * Call this after every change of the document. When the chosen role is gone, the standard choices
   * apply again, and undo does not bring back the choice.
   */
  follow(change: DocumentChange): void {
    if (change === 'replaced' || (this.#chosen && !this.#hasRole(this.#chosen.roleId))) {
      this.#chosen = undefined;
    }
  }

  #hasRole(roleId: Id): boolean {
    return this.#document.map?.roles.some(({ id }) => id === roleId) ?? false;
  }
}
