import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { savePicture } from './saveFile';

const picture = new Blob(['x'], { type: 'image/png' });
let saved;
let share;
function device(userAgent, answers = []) {
  share = vi.fn(() => {
    const name = answers.shift();
    return name ? Promise.reject(Object.assign(new Error(name), { name })) : Promise.resolve();
  });
  vi.stubGlobal('navigator', { userAgent, platform: '', maxTouchPoints: 5, canShare: () => true, share });
}
beforeEach(() => {
  saved = [];
  const a = { click: () => saved.push(a.download), remove: () => {} };
  vi.stubGlobal('document', { createElement: () => a, body: { appendChild: () => {} } });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a picture that is saved', () => {
  it('goes to the share sheet on an iPhone, where it can be put among the photos', async () => {
    device('iPhone');
    expect([await savePicture(picture, 'a.png'), saved]).toEqual(['shared', []]);
    device('iPhone', ['AbortError']);
    expect([await savePicture(picture, 'a.png'), saved]).toEqual([null, []]);
  });
  it('waits for another press when the first was too long ago, and is saved without one', async () => {
    const again = vi.fn(async () => true);
    device('iPhone', ['NotAllowedError']);
    expect([await savePicture(picture, 'a.png', again), saved, share.mock.calls.length]).toEqual(['shared', [], 2]);
    device('iPhone', ['NotAllowedError']);
    expect([await savePicture(picture, 'a.png', async () => false), saved]).toEqual(['saved', ['a.png']]);
    device('iPhone', ['NotAllowedError', 'DataError']);
    expect([await savePicture(picture, 'b.png', again), saved]).toEqual(['saved', ['a.png', 'b.png']]);
  });
  it('is a file like any other elsewhere, also where there is a share sheet', async () => {
    device('Android');
    expect([await savePicture(picture, 'a.png'), saved, share.mock.calls.length]).toEqual(['saved', ['a.png'], 0]);
  });
});
