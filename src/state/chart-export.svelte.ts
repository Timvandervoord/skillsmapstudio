import { createImageFileName, type ImageType } from '../core/file-name';
import type { ImageErrorCode, ImageStore } from '../platform/image-store';
import type { ChartChoices } from './chart-choices.svelte';
import type { Conversation } from './conversation.svelte';
import type { DocumentTexts } from './file-actions';
import type { GapChoices } from './gap-choices.svelte';
import { findGapObstacle, type GapObstacle } from './gap-needs';
import type { OpenDocument } from './open-document.svelte';

export type ChartObstacle = GapObstacle | Exclude<ChartChoices['status'], 'ready'>;

/** What the chart depends on. */
interface ChartSource {
  document: OpenDocument;
  conversation: Conversation;
  gapChoices: GapChoices;
  chartChoices: ChartChoices;
}

/** Saves the chart of the gap analysis as an image, one at a time, and tells when that did not work. */
export class ChartExport {
  #isSaving = false;
  #failure = $state.raw<{ error: ImageErrorCode; revision: number }>();
  readonly #source: ChartSource;
  readonly #images: ImageStore;
  readonly #getTexts: () => DocumentTexts;

  constructor(source: ChartSource, images: ImageStore, getTexts: () => DocumentTexts) {
    this.#source = source;
    this.#images = images;
    this.#getTexts = getTexts;
  }

  /** Why there is no chart to save. Nothing when there is one, and also without a document. */
  get obstacle(): ChartObstacle | undefined {
    const { document, gapChoices, chartChoices } = this.#source;
    if (!document.map) return undefined;
    const obstacle = findGapObstacle(document.map, gapChoices.result);
    if (obstacle) return obstacle;
    return chartChoices.status === 'ready' ? undefined : chartChoices.status;
  }

  /** Why the last `save` did not work. Disappears with the next try, and with the next change of the document. */
  get error(): ImageErrorCode | undefined {
    const failure = this.#failure;
    return failure?.revision === this.#source.document.revision ? failure.error : undefined;
  }

  /** Does nothing while another image is being made, so that a second click gives no second file. */
  async save(chart: SVGSVGElement, type: ImageType): Promise<void> {
    const error = await this.#save(chart, type);
    if (error) this.#failure = { error, revision: this.#source.document.revision };
  }

  /** Like `save`, but shows a failure in a window, because the menu closes. */
  async saveFromMenu(chart: SVGSVGElement, type: ImageType): Promise<void> {
    const error = await this.#save(chart, type);
    if (error) this.#source.conversation.tell({ code: 'image-failed', error });
  }

  async #save(chart: SVGSVGElement, type: ImageType): Promise<ImageErrorCode | undefined> {
    if (this.#isSaving) return undefined;
    this.#isSaving = true;
    this.#failure = undefined;
    try {
      const name = createImageFileName(
        this.#source.document.map?.title ?? '',
        this.#getTexts().fileName,
        type,
      );
      const result = await this.#images.save(name, chart, type);
      return result.status === 'failed' ? result.error : undefined;
    } finally {
      this.#isSaving = false;
    }
  }
}
