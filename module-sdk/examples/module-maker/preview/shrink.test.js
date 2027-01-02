// Pictures in the preview: big ones get small enough for the made-up data. The canvas is a stand-in here that says what was drawn; `weight` is how many bytes a dot of its JPEG takes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { smaller } from './shrink.js';

let canvas;
let weight;
beforeEach(() => {
  weight = 0.2;
  vi.stubGlobal('createImageBitmap', async (file) => {
    if (file.type === 'image/none') throw new Error('Remove image');
    return { width: 4000, height: 3000, close: vi.fn() };
  });
  vi.stubGlobal('document', {
    createElement: () => (canvas = { done: [], getContext: () => ({ fillRect: () => canvas.done.push('white'), drawImage: (from, x, y, w, h) => canvas.done.push([x, y, w, h]) }), toBlob: (fn, type, quality) => fn(new Blob([new Uint8Array(canvas.width * canvas.height * weight * quality)], { type })) }),
  });
});
afterEach(() => vi.unstubAllGlobals());
const file = (size, type = 'image/png') => new File([new Uint8Array(size)], 'cat.photo.png', { type });

describe('a picture that is added in the preview', () => {
  it('is made small when it has 4 MB, on white, with all of it in it', async () => {
    const small = await smaller(file(4_000_000));
    expect([small.type, small.name, small.size < 150_000, canvas.width, canvas.height, canvas.done]).toEqual(['image/jpeg', 'cat.photo.jpg', true, 640, 480, ['white', [0, 0, 640, 480]]]);
  });
  it('is made worse when it is still too big', async () => {
    weight = 0.8;
    expect((await smaller(file(4_000_000))).size).toBeLessThanOrEqual(150_000);
  });
  it('stays as it is when it is small, or nothing that can be read', async () => {
    const [small, none] = [file(90_000), file(200_000, 'image/none')];
    expect([await smaller(small), await smaller(none)]).toEqual([small, none]);
  });
});
