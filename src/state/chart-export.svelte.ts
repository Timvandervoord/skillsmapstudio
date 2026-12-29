import { createImageFileName, type ImageType } from '../core/file-name';
import type { ImageErrorCode, ImageStore } from '../platform/image-store';
import type { DocumentTexts } from './file-actions';
import type { OpenDocument } from './open-document.svelte';

/** Saves the chart as an image, one at a time, and remembers why the last one did not work. */
export class ChartExport {
  #isSaving = false;
  #failure = $state.raw<{ error: ImageErrorCode; revision: number }>();
  readonly #document: OpenDocument;
  readonly #images: ImageStore;
  readonly #getTexts: () => DocumentTexts;

  constructor(document: OpenDocument, images: ImageStore, getTexts: () => DocumentTexts) {
    this.#document = document;
    this.#images = images;
    this.#getTexts = getTexts;
  }

  /** Disappears with the next try, and with the next change of the document. */
  get error(): ImageErrorCode | undefined {
    const failure = this.#failure;
    return failure?.revision === this.#document.revision ? failure.error : undefined;
  }

  /** Does nothing while another image is being made, so that a second click gives no second file. */
  async save(chart: SVGSVGElement, type: ImageType): Promise<void> {
    if (this.#isSaving) return;
    this.#isSaving = true;
    this.#failure = undefined;
    try {
      const name = createImageFileName(
        this.#document.map?.title ?? '',
        this.#getTexts().fileName,
        type,
      );
      const result = await this.#images.save(name, chart, type);
      if (result.status === 'failed') {
        this.#failure = { error: result.error, revision: this.#document.revision };
      }
    } finally {
      this.#isSaving = false;
    }
  }
}
