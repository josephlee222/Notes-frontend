// The fonts to choose from: their rules and files, what is kept of them for offline use, and what an update of the app fetches.
import { existsSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FONTS } from './list';
import NAMES from './names.json';

const ROOT = new URL('../../', import.meta.url);
const OWN = Object.keys(FONTS).filter((id) => FONTS[id].own);

// Just enough of a browser.
const sheet = {
  cssRules: [],
  insertRule: (cssText, at) => sheet.cssRules.splice(at, 0, { cssText, style: { getPropertyValue: () => cssText.match(/font-family:([^;]+)/)[1] } }),
  deleteRule: (at) => sheet.cssRules.splice(at, 1),
};
const rules = () => sheet.cssRules.map((r) => r.cssText);
const boxes = new Map();
const box = (name) => boxes.get(name) || boxes.set(name, new Map()).get(name);
const full = (url) => new URL(url, 'https://notes.test').href;
const caches = {
  open: async (name) => ({
    match: async (url) => box(name).get(full(url))?.clone(),
    put: async (url, answer) => void box(name).set(full(url), answer),
    add: async (url) => void box(name).set(full(url), await fetch(url)),
    delete: async (url) => box(name).delete(full(url)),
    keys: async () => [...box(name).keys()].map((url) => ({ url })),
  }),
};
const kept = () => [...box('look-fonts').keys()].map((url) => url.match(/([\w-]+)\.woff2/)[1]).sort();
let online, asked, worker, load;
beforeEach(async () => {
  vi.useRealTimers();
  online = true;
  asked = [];
  worker = {};
  boxes.clear();
  sheet.cssRules.length = 0;
  vi.stubGlobal('location', { href: 'https://notes.test/' });
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => worker } });
  vi.stubGlobal('caches', caches);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('removeEventListener', () => {});
  vi.stubGlobal('document', {
    createElement: () => ({ sheet }),
    head: { appendChild: (el) => el },
    fonts: Object.assign([], { load: async () => (online ? [{ status: 'loaded' }] : [{ status: 'error' }]) }),
  });
  vi.stubGlobal('fetch', async (url) => {
    asked.push(url);
    if (!online) throw new TypeError('Failed to fetch');
    return new Response(url === '/fonts.json' ? JSON.stringify({ 'inter-latin-wght-normal': 'assets/look-inter-latin-wght-normal-new.woff2' }) : 'letters');
  });
  vi.resetModules();
  load = await import('./load');
});

const points = (ranges) =>
  ranges.split(',').flatMap((r) => {
    const [from, to = from] = r.trim().slice(2).split('-').map((n) => parseInt(n, 16));
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });

describe.each(OWN)('%s', (id) => {
  it('has its files, and rules for them', () => {
    const faces = load.facesOf(id);
    expect(faces.filter((f) => f.subset === 'latin' && f.style === 'normal').length).toBeGreaterThan(0);
    for (const { name } of faces) expect(existsSync(new URL(`.${load.FILES[name].split('?')[0]}`, ROOT)), name).toBe(true);
    expect(new Set(load.rulesOf(id).map((rule) => rule.match(/url\("(.+?)"/)[1]))).toEqual(new Set(faces.map((f) => load.FILES[f.name])));
    for (const rule of load.rulesOf(id)) {
      expect(rule).toMatch(/^@font-face\{font-family:("[\w ]+"|\w+);font-style:(normal|italic);font-weight:[\d ]+;font-display:swap;src:url\("[^"]+"\)format\("woff2"\);unicode-range:U\+[^;]+;size-adjust:[\d.]+%;/);
      const size = Number(rule.match(/size-adjust:([\d.]+)%/)[1]);
      expect(size).toBeGreaterThan(88);
      expect(size).toBeLessThan(125);
    }
  });

  it('finds every letter in the file that has it, and knows the weights, as its package says', () => {
    const faces = load.facesOf(id);
    const folder = new URL('..', new URL(`.${load.FILES[faces[0].name].split('?')[0]}`, ROOT));
    const css = ['index.css', '700.css'].map((f) => new URL(f, folder)).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
    const theirs = new Map([...css.matchAll(/font-weight: ([^;]+);\s*src: url\(\.\/files\/([\w-]+)\.woff2\)[^;]*;\s*unicode-range: ([^;]+);/g)].map(([, weight, name, range]) => [name, { weight, has: new Set(points(range)) }]));
    const upright = faces.filter((f) => f.style === 'normal');
    for (const f of upright) expect(theirs.get(f.name)?.weight, f.name).toBe(f.weight);
    const leftOut = id === 'opendyslexic' ? /\p{Script=Greek}/u : /^$/; // (see load.js)
    const missing = new Set();
    for (const weight of new Set(upright.map((f) => f.weight))) {
      const mine = upright.filter((f) => f.weight === weight).map((f) => ({ at: new Set(points(f.range)), has: theirs.get(f.name).has }));
      for (const point of mine.flatMap((f) => [...f.has])) {
        const letter = String.fromCodePoint(point);
        // (From U+2000 on there are symbols, and letters within others such as ⅷ and ﬁ: they may come from a system font.)
        if (point < 0x2000 && /\p{L}/u.test(letter) && !leftOut.test(letter) && !mine.some((f) => f.at.has(point) && f.has.has(point))) missing.add(letter);
      }
    }
    expect([...missing].join('')).toBe('');
  });

  it('is in the list in Settings with its own name, in a few letters', () => {
    expect(NAMES[id].name).toBe(FONTS[id].name);
    expect(NAMES[id].woff2.length).toBeLessThan(4096);
  });
});

it('has no bullet of OpenDyslexic, and no Greek', () => {
  const ranges = (id) => new Set(load.facesOf(id).flatMap((f) => points(f.range)));
  const [without, all] = [ranges('opendyslexic'), ranges('inter')];
  expect(['•', 'α', 'ἀ'].map((c) => [without, all].map((r) => r.has(c.codePointAt())))).toEqual([[false, true], [false, true], [false, true]]);
  expect(['…', '“', '·', 'é', 'ž', 'я'].every((c) => without.has(c.codePointAt()))).toBe(true);
});

it('draws titles (600) in the 700 of Nunito', () => {
  const weights = (id) => [...new Set(load.rulesOf(id).map((rule) => rule.match(/font-weight:([\d ]+)/)[1]))];
  expect(weights('nunito')).toEqual(['200 500', '700 1000']);
  expect(weights('inter')).toEqual(['100 900']);
});

it('knows no other fonts', () => {
  expect(Object.keys(NAMES)).toEqual(OWN);
  for (const id of ['roboto', 'system', 'app']) {
    load.declareFonts([id]);
    expect(sheet.cssRules).toEqual([]);
  }
});

describe('choosing a font', () => {
  it('gets its files for offline use and declares it once', async () => {
    await load.prepareFont('literata');
    await load.prepareFont('literata');
    expect(kept()).toEqual(['literata-latin-wght-italic', 'literata-latin-wght-normal']);
    expect(asked.length).toBe(2);
    expect(rules()).toEqual(load.rulesOf('literata'));
    online = false;
    await load.prepareFont('roboto');
  });

  it('fails offline, and leaves nothing behind', async () => {
    online = false;
    await expect(load.prepareFont('inter')).rejects.toThrow();
    expect(sheet.cssRules).toEqual([]);
    expect(kept()).toEqual([]);
  });

  it('works without a cache', async () => {
    vi.stubGlobal('caches', undefined);
    await load.prepareFont('inter');
    await load.keepFonts(['inter']);
    vi.stubGlobal('caches', { open: async () => Promise.reject(new DOMException('', 'SecurityError')) });
    await load.prepareFont('nunito');
    await load.keepFonts(['nunito']);
  });

  it('lets go of the last one, but not of what an update has fetched already', async () => {
    await load.prepareFont('inter');
    await load.prepareFont('literata');
    box('look-fonts').set(full('/assets/look-literata-latin-wght-normal-new.woff2'), new Response(''));
    worker.waiting = {};
    await load.keepFonts(['literata']);
    expect(kept()).toEqual(['literata-latin-wght-italic', 'literata-latin-wght-normal', 'look-literata-latin-wght-normal-new']);
    worker.waiting = null;
    await load.keepFonts(['literata']);
    expect(kept()).toEqual(['literata-latin-wght-italic', 'literata-latin-wght-normal']);
    expect(await box('settings').get(full('/__fonts')).json()).toEqual(['literata-latin-wght-italic', 'literata-latin-wght-normal']);
    await load.keepFonts([]);
    expect(kept()).toEqual([]);
    expect(box('settings').size).toBe(0);
  });
});

describe('a chosen font that could not be had', () => {
  it('is asked for again after a while, less and less often, until it is there', async () => {
    vi.useFakeTimers();
    const tries = vi.spyOn(document.fonts, 'load');
    online = false;
    await load.showFonts(['inter']);
    const first = tries.mock.calls.length;
    await vi.advanceTimersByTimeAsync(29e3);
    expect(tries.mock.calls.length).toBe(first);
    await vi.advanceTimersByTimeAsync(1e3);
    expect(tries.mock.calls.length).toBe(2 * first);
    await vi.advanceTimersByTimeAsync(30e3);
    expect(tries.mock.calls.length).toBe(2 * first);
    online = true;
    await vi.advanceTimersByTimeAsync(3600e3);
    expect(tries.mock.calls.length).toBe(3 * first);
    // Not when another one was chosen before it was clear that this one can't be had.
    online = false;
    const inter = load.showFonts(['inter']);
    await Promise.all([load.showFonts([]), inter]);
    const last = tries.mock.calls.length;
    await vi.advanceTimersByTimeAsync(3600e3);
    expect(tries.mock.calls.length).toBe(last);
  });

  it('gets new rules, as browsers keep to what came of the old ones', async () => {
    online = false;
    await load.showFonts(['inter', 'literata']);
    const old = [...sheet.cssRules];
    online = true;
    await load.showFonts(['inter', 'literata']);
    expect(rules()).toEqual([...load.rulesOf('inter'), ...load.rulesOf('literata')]);
    expect(sheet.cssRules.filter((r) => old.includes(r))).toEqual([]);
    const fresh = [...sheet.cssRules];
    await load.showFonts(['inter', 'literata']);
    expect(sheet.cssRules).toEqual(fresh);
  });
});

describe('the rules for frames', () => {
  it('have their files in them', async () => {
    const css = await load.fontCss('inter');
    expect(css.match(/src:url\("data:font\/woff2;base64,[\w+/=]+"\)/g).length).toBe(2); // latin-ext and latin
    expect(css).not.toContain('italic');
    expect(await load.fontCss('inter')).toBe(css);
    expect(asked.length).toBe(2);
    expect(await load.fontCss('system')).toBe('');
  });

  it('are asked for again after they could not be had', async () => {
    online = false;
    await expect(load.fontCss('inter')).rejects.toThrow();
    online = true;
    expect(await load.fontCss('inter')).toContain('data:');
  });
});

describe('an update of the app', () => {
  const install = async () => {
    const handlers = [];
    const self = { addEventListener: (type, fn) => type === 'install' && handlers.push(fn) };
    new Function('self', 'caches', 'fetch', readFileSync(new URL('public/push-sw.js', ROOT), 'utf8'))(self, caches, fetch);
    const work = [];
    for (const fn of handlers) fn({ waitUntil: (p) => work.push(p) });
    await Promise.all(work); // (would throw: an install that fails)
  };

  it('fetches its files of the chosen font', async () => {
    await load.keepFonts(['inter']);
    asked.length = 0;
    await install();
    expect(asked).toEqual(['/fonts.json', '/assets/look-inter-latin-wght-normal-new.woff2']);
    asked.length = 0;
    await install();
    expect(asked).toEqual(['/fonts.json']);
  });

  it('asks for nothing with the usual font, and goes on without a connection', async () => {
    await install();
    expect(asked).toEqual([]);
    await load.keepFonts(['inter']);
    online = false;
    await install();
  });
});
