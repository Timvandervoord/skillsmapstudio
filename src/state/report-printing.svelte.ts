import { flushSync } from 'svelte';
import type { GapChoices } from './gap-choices.svelte';
import { findGapObstacle, type GapObstacle, listProfileNeeds } from './gap-needs';
import type { OpenDocument } from './open-document.svelte';
import type { Section } from './section';

/** Each has the name of the section that shows the same. */
export type Report = Extract<Section, 'profile' | 'gaps'>;

const reports: readonly Section[] = ['profile', 'gaps'] satisfies Report[];

function isReport(section: Section): section is Report {
  return reports.includes(section);
}

/** Decides what is on paper. The report only exists around printing. */
export class ReportPrinting {
  /** What the user chose in the app. The browser itself only knows the section. */
  #requested: Report | undefined;
  /** Whether the browser started to print since the user chose that. */
  #hasStarted = false;
  #report = $state.raw<Report>();
  readonly #document: OpenDocument;
  readonly #gapChoices: GapChoices;
  readonly #printPage: () => void;

  constructor(document: OpenDocument, gapChoices: GapChoices, printPage: () => void) {
    this.#document = document;
    this.#gapChoices = gapChoices;
    this.#printPage = printPage;
  }

  /** The report that has to be in the page now. Without one, the browser prints the sheet. */
  get report(): Report | undefined {
    return this.#report;
  }

  /** Tells why there is nothing to report. Gives nothing when there is, and also without a document. */
  findObstacle(report: Report): GapObstacle | undefined {
    const { map } = this.#document;
    if (!map) return undefined;
    return report === 'profile'
      ? listProfileNeeds(map)[0]
      : findGapObstacle(map, this.#gapChoices.result);
  }

  /** Prints a report, whatever section is open. Does nothing when there is nothing to report. */
  print(report: Report): void {
    if (!this.#canPrint(report)) return;
    this.#requested = report;
    this.#hasStarted = false;
    try {
      // Not left to `beforeprint`: in there, Chromium does not let a script that asked for printing
      // add new parts to a page with Trusted Types, which Svelte uses.
      this.#report = report;
      flushSync();
      this.#printPage();
    } catch (error) {
      this.forget();
      throw error;
    }
    // Safari on an iPad or iPhone still has to start here. `forget` then follows later.
    if (this.#hasStarted) this.forget();
  }

  /**
   * Call this when the browser starts to print, also when the user did not ask the app for it. For
   * a section without a report, or with nothing to report, the browser prints the sheet.
   */
  start(section: Section): void {
    this.#hasStarted = true;
    const report = this.#requested ?? section;
    this.#report = isReport(report) && this.#canPrint(report) ? report : undefined;
  }

  /**
   * Call this when the browser is done. A report that the user asked for stays until `forget`,
   * because Safari can make the pages again when the user chooses other paper.
   */
  finish(): void {
    if (!this.#requested) this.#report = undefined;
  }

  /**
   * Call this when the user goes on with the app, so that nothing stays of a report that the browser
   * did not print, or of which it did not tell that it was done.
   */
  forget(): void {
    this.#requested = undefined;
    this.#report = undefined;
  }

  #canPrint(report: Report): boolean {
    return this.#document.map !== undefined && !this.findObstacle(report);
  }
}
