import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createImageStore } from './image-store';

/** Only what the store uses of the page. A real one is in the e2e tests. */
class FakeNode {
  removed = false;
  attributes: { name: string; value: string }[] = [];
  childNodes: FakeNode[] = [];
  nodeType: number;
  nodeValue: string | null;
  constructor(nodeType: number, nodeValue: string | null = null) {
    this.nodeType = nodeType;
    this.nodeValue = nodeValue;
  }
  remove() {
    this.removed = true;
  }
  get children() {
    return this.childNodes.filter(({ nodeType }) => nodeType === element);
  }
  removeAttribute(name: string) {
    this.attributes = this.attributes.filter((attribute) => attribute.name !== name);
  }
  getAttribute(name: string) {
    return this.attributes.find((attribute) => attribute.name === name)?.value ?? null;
  }
}

const element = 1;
const text = 3;
const comment = 8;
const Node = { TEXT_NODE: text, COMMENT_NODE: comment };

let copy: FakeNode;
let link: { href: string; download: string; click: ReturnType<typeof vi.fn> };
let canvas: {
  width: number;
  height: number;
  getContext: () => unknown;
  toBlob: (callback: (blob: Blob | null) => void, type: string) => void;
};
let context: Record<'fillRect' | 'drawImage', ReturnType<typeof vi.fn>> & { fillStyle: string };
let imageLoads: boolean;
const png = new Blob(['png'], { type: 'image/png' });
const createObjectURL = vi.fn<(blob: Blob) => string>();
const revokeObjectURL = vi.fn();

class FakeImage extends EventTarget {
  set src(_: string) {
    queueMicrotask(() => this.dispatchEvent(new Event(imageLoads ? 'load' : 'error')));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  copy = new FakeNode(element);
  copy.attributes = [
    { name: 'width', value: '1000' },
    { name: 'height', value: '1200' },
  ];
  link = { href: '', download: '', click: vi.fn() };
  context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (callback) => callback(png),
  };
  imageLoads = true;
  let count = 0;
  createObjectURL.mockReset().mockImplementation(() => `blob:${(count += 1)}`);
  revokeObjectURL.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) =>
    blob instanceof Blob ? createObjectURL(blob) : '',
  );
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revokeObjectURL);
  vi.stubGlobal('document', {
    importNode: vi.fn(() => copy),
    createElement: (name: string) => (name === 'a' ? link : canvas),
  });
  vi.stubGlobal('Node', Node);
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString = () => '<svg/>';
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The store only passes the chart on to the page.
const chart: SVGSVGElement = Object.create(null);
const save = (type: 'png' | 'svg') => createImageStore().save(`Bakery.${type}`, chart, type);

describe('svg', () => {
  it('downloads the chart as XML', async () => {
    expect(await save('svg')).toEqual({ status: 'done' });
    expect(link).toMatchObject({ href: 'blob:1', download: 'Bakery.svg' });
    expect(link.click).toHaveBeenCalledOnce();
    const [blob] = createObjectURL.mock.calls[0] ?? [];
    expect(blob?.type).toBe('image/svg+xml');
    expect(await blob?.text()).toBe('<svg/>');
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:1');
  });

  it('leaves out comments and styles, and characters that would break the file', async () => {
    const [remark, label] = [new FakeNode(comment, ' '), new FakeNode(text, 'Ba\u0000king\ud83c')];
    const group = new FakeNode(element);
    group.attributes = [
      { name: 'class', value: 'svelte-1' },
      { name: 'style', value: 'color: red' },
      { name: 'aria-label', value: 'Zo\u000be' },
    ];
    group.childNodes = [new FakeNode(comment, 'x'), label];
    copy.childNodes = [remark, group];
    await save('svg');
    expect(remark.removed).toBe(true);
    expect(group.removed).toBe(false);
    expect(group.childNodes[0]?.removed).toBe(true);
    expect(label.nodeValue).toBe('Baking');
    expect(group.attributes).toEqual([{ name: 'aria-label', value: 'Zoe' }]);
  });

  it('reports that the download could not start', async () => {
    link.click.mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(await save('svg')).toEqual({ status: 'failed', error: 'write-failed' });
  });

  it('reports a chart that cannot be copied', async () => {
    vi.stubGlobal('XMLSerializer', undefined);
    expect(await save('svg')).toEqual({ status: 'failed', error: 'image-failed' });
    expect(link.click).not.toHaveBeenCalled();
  });
});

describe('png', () => {
  it('draws the chart on white, at least 2000 pixels wide', async () => {
    expect(await save('png')).toEqual({ status: 'done' });
    expect(canvas).toMatchObject({ width: 2000, height: 2400 });
    expect(context.fillStyle).toBe('#ffffff');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 2000, 2400);
    expect(context.drawImage).toHaveBeenCalledWith(expect.any(FakeImage), 0, 0, 2000, 2400);
    expect(context.fillRect.mock.invocationCallOrder[0]).toBeLessThan(
      context.drawImage.mock.invocationCallOrder[0] ?? 0,
    );
    expect(createObjectURL.mock.calls[1]?.[0]).toBe(png);
    expect(link).toMatchObject({ href: 'blob:2', download: 'Bakery.png' });
    // The drawing is ready, but the download still needs its address.
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:1');
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:2');
  });

  it('makes a small chart larger, and keeps the shape', async () => {
    copy.attributes = [
      { name: 'width', value: '300' },
      { name: 'height', value: '150' },
    ];
    await save('png');
    expect(canvas.width).toBeGreaterThanOrEqual(2000);
    expect(canvas.width / canvas.height).toBeCloseTo(2, 2);
  });

  it.each([
    ['the image does not load', () => (imageLoads = false)],
    ['the browser gives no canvas', () => (canvas.getContext = () => null)],
    ['the browser cannot make a file of it', () => (canvas.toBlob = (callback) => callback(null))],
    [
      'drawing throws',
      () =>
        (canvas.toBlob = () => {
          throw new DOMException('tainted', 'SecurityError');
        }),
    ],
  ])('reports that %s, and cleans up', async (_, breakIt) => {
    breakIt();
    expect(await save('png')).toEqual({ status: 'failed', error: 'image-failed' });
    expect(link.click).not.toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:1');
  });
});
