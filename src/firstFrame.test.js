import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, TEXT_SIZES } from './appearance';
import { firstFrame, paint } from './paint';
import { ACCENTS, colorsOf } from './palette';

const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const html = read('index.html');
const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const light = colorsOf({ mode: 'light', accent: 'amber' });
const dark = colorsOf({ mode: 'dark', accent: 'amber' });
const usual = { light: [light.background, light.surface], dark: [dark.background, dark.surface] };

/** A page as index.html starts it, which counts what is written to it. */
function pageOf(stored = {}) {
  const page = { writes: [], preloads: [] };
  const counted = (object, name = '') => new Proxy(object, { set: (o, k, v) => (page.writes.push(name + k), (o[k] = v), true), deleteProperty: (o, k) => (page.writes.push(name + k), delete o[k]) });
  const style = { fontSize: '', setProperty: (k, v) => (page.writes.push(k), (style[k] = String(v))), removeProperty: (k) => (page.writes.push(k), delete style[k]), getPropertyValue: (k) => style[k] || '' };
  const root = { dataset: counted({}), style: counted(style) };
  const metas = [...html.matchAll(/<meta name="theme-color" media="([^"]*)" content="([^"]*)"/g)].map(([, media, content]) => counted({ media, content }, 'bar '));
  page.globals = {
    document: {
      documentElement: root,
      currentScript: { dataset: { signIn: '/a.js /b.js' } },
      querySelectorAll: () => metas,
      createElement: () => ({ dataset: {} }),
      head: { append: (el) => page.preloads.push(el.href) },
    },
    localStorage: { getItem: (k) => stored[k] ?? null, setItem: (k) => page.writes.push(k), removeItem: (k) => page.writes.push(k) },
    location: { pathname: '/' },
  };
  // What is seen of it with a device in the light or the dark theme: the styles in index.html, and the bar whose media fits.
  page.seen = (device) => {
    const theme = root.dataset.theme || device;
    return { theme, page: style[`--page-${theme}`] || html.match(new RegExp(`\\[data-theme=${theme}\\] body \\{ background: var\\(--page-${theme}, (#\\w{6})\\)`))[1], bar: metas.find((m) => m.media.includes(device)).content, size: style.fontSize };
  };
  page.start = () => {
    new Function(...Object.keys(page.globals), inline[0])(...Object.values(page.globals));
    return page;
  };
  return page;
}

describe('the script in index.html that sets the look of the first frame', () => {
  // Without its hash in the policy browsers don't run it, and people who chose the dark theme get a white flash again.
  it('is the one that nginx.conf lets run', () => {
    const allowed = read('nginx.conf').match(/script-src ([^;]*);/)[1].match(/'sha256-[^']*'/g);
    expect(inline).toHaveLength(1);
    expect(allowed).toEqual(inline.map((text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`));
  });

  const looks = { nothing: undefined, blue: { ...DEFAULTS, accent: 'blue', tinted: true, textSize: 125 }, black: { ...DEFAULTS, black: true } };
  for (const device of ['light', 'dark'])
    for (const chosen of [null, 'system', 'light', 'dark'])
      it.each(Object.keys(looks))(`shows a ${device} device with ${chosen || 'no'} theme chosen its page (%s)`, (name) => {
        const frame = looks[name] && firstFrame(looks[name]);
        const { seen } = pageOf({ 'notes.theme': chosen, 'notes.look': frame?.join(' ') }).start();
        const theme = chosen === 'light' || chosen === 'dark' ? chosen : device;
        const [page, bar] = frame ? frame.slice(theme === 'dark' ? 2 : 0) : usual[theme];
        expect(seen(device)).toEqual({ theme, page, bar, size: frame?.[4] || '' });
      });

  it('takes whatever can be chosen', () => {
    for (const accent of [...Object.keys(ACCENTS), '#000000', '#ffffff', '#00FF00'])
      for (const textSize of TEXT_SIZES)
        for (const tinted of [true, false])
          for (const black of [true, false]) {
            const frame = firstFrame({ accent, tinted, black, textSize });
            const { seen } = pageOf({ 'notes.look': frame.join(' ') }).start();
            expect([seen('light').page, seen('light').bar, seen('dark').page, seen('dark').bar, seen('dark').size]).toEqual(frame);
          }
  });

  const ok = '#111111 #222222 #333333 #444444';
  it.each(['', ' ', 'null', '{"light":"#111111"}', ok, `${ok} `, `${ok} 110`, `${ok} 110px`, `${ok} 10%`, `${ok} 49%`, `${ok} 201%`, `${ok} 1100%`, `${ok} calc(1%)`, `${ok} 110% x`, ok.replace('#3', 'red#3') + ' 110%', '#111 #222 #333 #444 100%', '#gggggg #222222 #333333 #444444 100%', 'url(x) #222222 #333333 #444444 100%'])('leaves out what is no look: %j', (junk) => {
    const page = pageOf({ 'notes.look': junk, 'notes.theme': 'dark' }).start();
    expect(page.seen('light')).toEqual({ theme: 'dark', page: dark.background, bar: dark.surface, size: '' });
    expect(page.preloads).toEqual(['/a.js', '/b.js']); // (and goes on)
  });
  it.each(['50%', '99%', '100%', '200%'])('takes a text size of %s', (size) => expect(pageOf({ 'notes.look': `${ok} ${size}` }).start().seen('light').size).toBe(size));

  it('asks for the files of the sign-in page only when that comes', () => {
    expect(pageOf({ 'notes.token': 'x' }).start().preloads).toEqual([]);
    const shared = pageOf();
    shared.globals.location.pathname = '/s/abc';
    expect(shared.start().preloads).toEqual([]);
  });
  it('leaves everything as the device is where there is no storage', () => {
    const page = pageOf();
    page.globals.localStorage = { getItem: () => { throw new Error('blocked'); } };
    expect(page.start().seen('dark')).toEqual({ theme: 'dark', page: dark.background, bar: dark.surface, size: '' });
  });
});

// (What else the app does with the look: paint.test.js.)
describe('the app', () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it.each([110, 100])('changes nothing of the first frame when it draws the same look (text size %d%%)', (textSize) => {
    vi.useFakeTimers();
    const look = { ...DEFAULTS, theme: 'dark', accent: 'green', tinted: true, textSize };
    const page = pageOf({ 'notes.theme': 'dark', 'notes.look': firstFrame(look).join(' ') }).start();
    for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
    page.writes.length = 0;
    paint(true, look, 'en');
    expect(page.writes).toEqual([]);
  });
});

// They are written by hand in these files, which can't ask palette.js.
describe('the colours outside the app', () => {
  const hex = (colour) => colour.toLowerCase().replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3');

  it('of the page before the app is there are those of the app', () => {
    const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    const used = [...style.matchAll(/var\(--page-(light|dark), (#\w+)\)/g)];
    expect(used).toHaveLength(4);
    for (const [, theme, colour] of used) expect(colour).toBe(usual[theme][0]);
    expect([...html.matchAll(/scheme: (light|dark)\)" content="(#\w+)"/g)].map(([, theme, colour]) => [theme, colour])).toEqual([['light', light.surface], ['dark', dark.surface]]);
    expect(inline[0].match(/lightBar = '(#\w+)'/)[1]).toBe(light.surface);
    expect(inline[0].match(/darkBar = '(#\w+)'/)[1]).toBe(dark.surface);
  });
  it('of the manifests are those of the page', () => {
    const colours = [...read('vite.config.js').matchAll(/(?:theme|background)_color: '(#\w+)'/g)].map((m) => m[1]);
    expect(colours.sort()).toEqual([dark.background, dark.background, light.background, light.background]);
  });
  it('of a module, until the app has told it, are those of the app', () => {
    const [root] = read('module-sdk/kit/kit.css').match(/:root \{[^}]*\}/);
    const said = Object.fromEntries([...root.matchAll(/--notes-([\w-]+): (#\w+);/g)].map(([, name, colour]) => [name.replace(/-(\w)/g, (_, c) => c.toUpperCase()), hex(colour)]));
    for (const name of ['background', 'surface', 'paper', 'primary', 'onPrimary', 'accent', 'onAccent', 'primaryContainer', 'onPrimaryContainer']) expect([name, said[name]]).toEqual([name, hex(light[name])]);
  });
});
