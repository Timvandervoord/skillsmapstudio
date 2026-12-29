import type { ImageType } from '../core/file-name';
import { removeInvalidXmlCharacters } from '../core/xml-text';
import { startDownload } from './download';
import { type Failed, failed } from './file-store';

/** `image-failed`: there is no image. `write-failed`: there is one, but it cannot be downloaded. */
export type ImageErrorCode = 'image-failed' | 'write-failed';

/** Done as soon as the download starts. */
export type ImageResult = { status: 'done' } | Failed<ImageErrorCode>;

/** Saves a chart as an image, whether or not it is on the page. Nothing here throws. */
export interface ImageStore {
  /**
   * @param chart has a `width` and `height` in pixels, and does not depend on the style of the page.
   *   Does not change.
   */
  save(name: string, chart: SVGSVGElement, type: ImageType): Promise<ImageResult>;
}

const minimumPngWidth = 2000;

/** Always downloads, also in a browser that can write to files: an image is not a working file. */
export function createImageStore(): ImageStore {
  return {
    async save(name, chart, type) {
      let content: Blob;
      try {
        const copy = copyChart(chart);
        const xml = new XMLSerializer().serializeToString(copy);
        const svg = new Blob([xml], { type: 'image/svg+xml' });
        content = type === 'svg' ? svg : await drawPng(svg, readSize(copy));
      } catch {
        return failed('image-failed');
      }
      try {
        startDownload(name, content);
      } catch {
        return failed('write-failed');
      }
      return { status: 'done' };
    },
  };
}

function copyChart(chart: SVGSVGElement): SVGSVGElement {
  const copy = document.importNode(chart, true);
  cleanElement(copy);
  return copy;
}

/** Leaves only what belongs in a file: the page adds comments and classes for its own use. */
function cleanElement(element: Element): void {
  element.removeAttribute('class');
  element.removeAttribute('style');
  for (const attribute of element.attributes) {
    attribute.value = removeInvalidXmlCharacters(attribute.value);
  }
  for (const node of [...element.childNodes]) {
    if (node.nodeType === Node.COMMENT_NODE) node.remove();
    else if (node.nodeType === Node.TEXT_NODE)
      node.nodeValue = removeInvalidXmlCharacters(node.nodeValue ?? '');
  }
  for (const child of element.children) cleanElement(child);
}

interface Size {
  width: number;
  height: number;
}

function readSize(chart: SVGSVGElement): Size {
  return {
    width: Number(chart.getAttribute('width')),
    height: Number(chart.getAttribute('height')),
  };
}

/** @throws when the browser cannot draw the image or make a file of it */
async function drawPng(svg: Blob, { width, height }: Size): Promise<Blob> {
  const url = URL.createObjectURL(svg);
  try {
    const image = await loadImage(url);
    // Whole steps keep thin lines sharp.
    const scale = Math.max(2, Math.ceil(minimumPngWidth / width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The browser has no canvas');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((png) => {
        if (png) resolve(png);
        else reject(new Error('The browser cannot make this image'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () => reject(new Error('The image does not load')));
    image.src = url;
  });
}
