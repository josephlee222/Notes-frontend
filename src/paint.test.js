// What the look changes outside the MUI theme, on a tiny made-up page: see paint.js. (What index.html does with what is kept is
// in firstFrame.test.js.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./session', () => ({ onSignOut: () => {}, signedInAccount: () => null }));
vi.mock('./api', () => ({ api: () => {} }));

let root;
let metas;
let manifest;
let disk;
let writes; // every change of the page or of what is kept
let blocked;
let paint;
let coverBars;
let DEFAULTS;
let TEXT_SIZES;
let colorsOf;

const counted = (object) => new Proxy(object, {
  set: (o, k, v) => (writes.push(k), (o[k] = v), true),
  deleteProperty: (o, k) => (writes.push(k), delete o[k]),
});
const look = (changes) => ({ ...DEFAULTS, ...changes });
const page = () => ({ theme: root.dataset.theme, size: root.style.fontSize, ...Object.fromEntries(root.style.vars) });
const bars = () => metas.map((m) => m.content);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  [writes, disk, blocked] = [[], new Map(), false];
  const vars = new Map();
  root = {
    dataset: counted({}),
    style: counted({ vars, fontSize: '', getPropertyValue: (k) => vars.get(k) ?? '', setProperty: (k, v) => (writes.push(k), vars.set(k, String(v))), removeProperty: (k) => (writes.push(k), vars.delete(k)) }),
  };
  metas = ['light', 'dark'].map((theme) => counted({ media: `(prefers-color-scheme: ${theme})`, content: theme === 'dark' ? '#212121' : '#f5f5f5' }));
  const link = { href: '/manifest.webmanifest', getAttribute: () => link.href, setAttribute: (_, v) => (link.href = v) };
  manifest = link;
  const open = () => {
    if (blocked) throw new Error('blocked');
  };
  vi.stubGlobal('document', { documentElement: root, querySelectorAll: () => metas, querySelector: () => link, addEventListener: () => {} });
  vi.stubGlobal('localStorage', {
    getItem: (k) => (open(), disk.get(k) ?? null),
    setItem: (k, v) => (open(), writes.push(k), disk.set(k, v)),
    removeItem: (k) => (open(), disk.delete(k)),
  });
  vi.stubGlobal('requestAnimationFrame', (fn) => setTimeout(fn, 16));
  vi.stubGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
  ({ paint, coverBars } = await import('./paint'));
  ({ DEFAULTS, TEXT_SIZES } = await import('./appearance'));
  ({ colorsOf } = await import('./palette'));
});
afterEach(() => vi.useRealTimers());

describe('paint', () => {
  it('leaves everything as it always was while nothing is chosen', () => {
    paint(false, look(), 'en');
    expect(page()).toEqual({ theme: 'light', size: '', '--page-light': '#f5f5f5', '--page-dark': '#1c1c1c' });
    expect([bars(), disk.size]).toEqual([['#f5f5f5', '#212121'], 0]);
    paint(true, look(), 'en');
    expect(page()).toEqual({ theme: 'dark', size: '', '--page-light': '#f5f5f5', '--page-dark': '#1c1c1c' });
  });

  it('keeps the colours of the page for the next start, in both themes, and takes them away again', () => {
    const chosen = look({ accent: 'blue', tinted: true, black: true });
    const [light, dark] = [colorsOf({ ...chosen, mode: 'light' }), colorsOf({ ...chosen, mode: 'dark' })];
    paint(false, chosen, 'en');
    expect(disk.get('notes.look')).toBe(`${light.background} ${light.surface} ${dark.background} ${dark.surface} 100%`);
    expect(page()).toMatchObject({ '--page-light': light.background, '--page-dark': '#000000' });
    expect(light.background).not.toBe('#f5f5f5');
    // An accent alone changes nothing of the page, so there is nothing to keep.
    paint(false, look({ accent: 'blue' }), 'en');
    expect([disk.size, page()['--page-light'], page()['--page-dark']]).toEqual([0, '#f5f5f5', '#1c1c1c']);
  });

  it('keeps every text size in a form that index.html takes', () => {
    for (const textSize of TEXT_SIZES) {
      paint(false, look({ textSize }), 'en');
      const usual = textSize === 100;
      expect([root.style.fontSize, disk.get('notes.look')]).toEqual(usual ? ['', undefined] : [`${textSize}%`, `#f5f5f5 #f5f5f5 #1c1c1c #212121 ${textSize}%`]);
    }
    paint(false, look(), 'en');
    expect([root.style.fontSize, disk.size]).toEqual(['', 0]);
  });

  it('sets how notes are set only where that is not as in the app', () => {
    paint(false, look({ noteFont: 'literata', spacing: 'relaxed' }), 'ja');
    expect(page()).toMatchObject({ '--note-font': expect.stringMatching(/^Literata, .*Mincho.*, serif$/), '--note-leading': '1.15' });
    paint(false, look({ noteFont: 'literata', spacing: 'compact' }), 'en');
    expect(page()).toMatchObject({ '--note-font': expect.not.stringContaining('Mincho'), '--note-leading': '0.88' });
    // (The others are of a newer app, and this one hasn't got what it chose.)
    for (const usual of [{}, { noteFont: 'futura', spacing: 'airy' }, { noteFont: 'constructor', spacing: 'constructor' }]) {
      paint(false, look({ noteFont: 'inter', spacing: 'compact' }), 'en');
      paint(false, look(usual), 'en');
      expect(Object.keys(page())).toEqual(['theme', 'size', '--page-light', '--page-dark']);
    }
  });

  it('leaves room for the tails of letters in every font but the usual one', () => {
    const tails = (changes) => (paint(false, look(changes), 'en'), page()['--tails']);
    expect([{}, { font: 'futura' }, { noteFont: 'roboto' }].map(tails)).toEqual([undefined, undefined, undefined]);
    expect([{ font: 'handwriting' }, { noteFont: 'handwriting' }, { font: 'literata', noteFont: 'roboto' }].map(tails)).toEqual(['0.05em', '0.05em', '0.05em']);
  });

  it('joins letters as Roboto does, and in no other font', () => {
    const joined = (changes) => (paint(false, look(changes), 'en'), page()['font-variant-ligatures'] !== 'none');
    expect([{}, { font: 'inter', noteFont: 'roboto' }, { font: 'futura' }].map(joined)).toEqual([true, true, true]);
    expect([{ font: 'jetbrains' }, { noteFont: 'jetbrains' }].map(joined)).toEqual([false, false]);
  });

  it("gives the browser's bars the colour of the app's own theme, or one for each theme of the device", () => {
    const chosen = { accent: 'green', tinted: true };
    const [light, dark] = ['light', 'dark'].map((mode) => colorsOf({ ...chosen, mode }).surface);
    paint(true, look({ ...chosen, theme: 'system' }), 'en');
    expect(bars()).toEqual([light, dark]);
    paint(true, look({ ...chosen, theme: 'dark' }), 'en');
    expect(bars()).toEqual([dark, dark]);
    paint(false, look({ ...chosen, theme: 'light' }), 'en');
    expect(bars()).toEqual([light, light]);
    // While a picture lies over the page they are its colour, also when the look changes meanwhile.
    coverBars('#000');
    paint(false, look({ theme: 'light' }), 'en');
    expect(bars()).toEqual(['#000', '#000']);
    coverBars();
    expect(bars()).toEqual(['#f5f5f5', '#f5f5f5']);
  });

  it('names the manifest once a colour has come to rest', () => {
    for (const accent of ['#2b6be4', '#2b6be5', '#2b6be6']) {
      paint(false, look({ accent, tinted: true }), 'en');
      vi.advanceTimersByTime(100);
    }
    expect(manifest.href).toBe('/manifest.webmanifest');
    vi.runAllTimers();
    expect(manifest.href).toBe(`/manifest${page()['--page-light'].replace('#', '-')}.webmanifest`);
    paint(true, look(), 'en');
    vi.runAllTimers();
    expect(manifest.href).toBe('/manifest-dark.webmanifest');
  });

  it('writes only what is different', () => {
    const chosen = look({ accent: 'teal', tinted: true, textSize: 110, noteFont: 'inter', spacing: 'relaxed' });
    paint(false, chosen, 'en');
    vi.runAllTimers();
    writes = [];
    paint(false, { ...chosen }, 'en');
    vi.runAllTimers();
    expect(writes).toEqual([]);
    paint(false, { ...chosen, spacing: 'compact' }, 'en');
    vi.runAllTimers();
    expect(writes).toEqual(['--note-leading']);
  });

  it('says so while the colours change, but not for the first ones', () => {
    paint(false, look(), 'en');
    expect(root.dataset).not.toHaveProperty('painting');
    paint(true, look(), 'en');
    expect(root.dataset.painting).toBe('');
    vi.runAllTimers();
    expect(root.dataset).not.toHaveProperty('painting');
  });

  it('works where storage is blocked', () => {
    blocked = true;
    paint(true, look({ tinted: true, accent: 'red' }), 'en');
    expect([page().theme, bars()[1]]).toEqual(['dark', colorsOf({ mode: 'dark', accent: 'red', tinted: true }).surface]);
  });
});
