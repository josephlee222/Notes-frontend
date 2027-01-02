// The fonts that the app has files for (`own` in list.js): their files and the @font-face rules. Fetched when one is used.
//
// The rules are made here, not taken from the packages: each stylesheet of a build is in everybody's precache. They only name
// the files. A browser fetches those of a font that is drawn, for the letters that are there (unicode-range).
import { FONTS } from './list';
import { arrived } from './use';

// (All letters of OpenDyslexic that aren't in its other files are in one called "extra". Those of the others have symbols, up to
// 110 KB for an arrow: system fonts have them too. Its Greek is left out: letters of very different sizes, and in italics some
// lie on top of each other.)
const FOUND = import.meta.glob(
  [
    '../../node_modules/@fontsource-variable/{inter,nunito,atkinson-hyperlegible-next,literata,jetbrains-mono}/files/*-wght-*.woff2',
    '../../node_modules/@fontsource/{opendyslexic,patrick-hand}/files/*.woff2',
    '!**/{inter,nunito,atkinson-hyperlegible-next,literata,jetbrains-mono,patrick-hand}-extra-*',
    '!**/opendyslexic-greek-*',
  ],
  { eager: true, exhaustive: true, query: '?url&no-inline', import: 'default' },
);
/** Name -> address: 'inter-latin-wght-normal' -> '/assets/look-inter-latin-wght-normal-….woff2' */
export const FILES = Object.fromEntries(Object.entries(FOUND).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.woff2'.length), url]));

//   files   how the names of its files start
//   x       how high its small letters are, in em at the usual weight (scripts/fontNames.py prints it)
//   wght    its weights, where one file has them all. The others have a file for 400, and for 700 if they come in bold.
const FACES = {
  inter: { files: 'inter', x: 0.546, wght: '100 900' },
  nunito: { files: 'nunito', x: 0.493, wght: '200 1000' },
  atkinson: { files: 'atkinson-hyperlegible-next', x: 0.496, wght: '200 800' },
  opendyslexic: { files: 'opendyslexic', x: 0.56 },
  literata: { files: 'literata', x: 0.507, wght: '200 900' },
  jetbrains: { files: 'jetbrains-mono', x: 0.55, wght: '100 800' },
  handwriting: { files: 'patrick-hand', x: 0.468 },
};
// Every font is drawn as large as Roboto: with small letters of the same height, and as much room above and below (without
// that, text sits up to 2px lower in a button). Safari only knows the first.
const ROBOTO = { x: 0.528, ascent: 0.928, descent: 0.244 };
const percent = (n) => `${Math.round(n * 1000) / 10}%`;
export function metricsOf(id) {
  const size = ROBOTO.x / FACES[id].x;
  return `size-adjust:${percent(size)};ascent-override:${percent(ROBOTO.ascent / size)};descent-override:${percent(ROBOTO.descent / size)};line-gap-override:0%`;
}

// Google's ranges, as Roboto has them. Where two have a character, the last one counts.
const RANGES = {
  'cyrillic-ext': 'U+460-52F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F',
  cyrillic: 'U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116',
  'greek-ext': 'U+1F00-1FFF',
  greek: 'U+370-377,U+37A-37F,U+384-38A,U+38C,U+38E-3A1,U+3A3-3FF',
  vietnamese: 'U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303-304,U+308-309,U+323,U+329,U+1EA0-1EF9,U+20AB',
  'latin-ext': 'U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  latin: 'U+0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
const SUBSETS = Object.entries({ extra: ['cyrillic-ext', 'vietnamese', 'latin-ext'].map((s) => RANGES[s]).join(), ...RANGES });
// The bullet of OpenDyslexic is a large black block: the next font in the list has a better one.
const rangeFor = (id, range) => (id === 'opendyslexic' ? range.replace('U+2000-206F', 'U+2000-2021,U+2023-206F') : range);

/** The faces of a font: [{ name (of the file), subset, range, weight, style }]. */
export function facesOf(id) {
  const { files, wght } = FACES[id];
  const weights = wght ? { wght } : { 400: '400', 700: '700' };
  const all = SUBSETS.flatMap(([subset, range]) =>
    Object.entries(weights).flatMap(([w, weight]) => ['normal', 'italic'].map((style) => ({ name: `${files}-${subset}-${w}-${style}`, subset, range: rangeFor(id, range), weight, style }))),
  );
  return all.filter((f) => FILES[f.name]);
}
const ruleOf = (id, { range, weight, style }, url) =>
  `@font-face{font-family:${FONTS[id].family};font-style:${style};font-weight:${weight};font-display:swap;src:url("${url}")format("woff2");unicode-range:${range};${metricsOf(id)}}`;
// Titles and headings have 600. In Nunito that is hardly bolder than 400, so it is drawn with its 700.
const weightsOf = (id, weight) => (id === 'nunito' ? ['200 500', '700 1000'] : [weight]);
export const rulesOf = (id) => facesOf(id).flatMap((f) => weightsOf(id, f.weight).map((weight) => ruleOf(id, { ...f, weight }, FILES[f.name])));
const latin = (id) => facesOf(id).filter((f) => f.subset === 'latin');

let sheet;
const declared = new Set();
/** Puts the rules of fonts into the page, once. (One by one: written anew, the style element would load all of them again.) */
export function declareFonts(ids) {
  for (const id of ids) {
    if (!FACES[id] || declared.has(id)) continue;
    declared.add(id);
    sheet ||= document.head.appendChild(document.createElement('style')).sheet;
    for (const rule of rulesOf(id)) sheet.insertRule(rule, sheet.cssRules.length);
  }
}
const plain = (family) => family.replace(/["']/g, '');
const failed = new Set();
/** A file that couldn't be fetched once is never asked for again, so its rules are made anew. (The faces alone don't say it:
 *  Chrome makes all of them anew, as if nothing had failed, when the rules of another font change.) */
function renewFont(id) {
  const family = plain(FONTS[id].family);
  if (!declared.has(id) || (!failed.delete(id) && ![...document.fonts].some((f) => f.status === 'error' && plain(f.family) === family))) return;
  for (let i = sheet.cssRules.length; i--; ) if (plain(sheet.cssRules[i].style.getPropertyValue('font-family')) === family) sheet.deleteRule(i);
  declared.delete(id);
}
/** Until the font can be drawn in the weights of text. Throws when it can't. */
async function loadFont(id, styles) {
  renewFont(id);
  declareFonts([id]);
  const loaded = await Promise.all(styles.flatMap((style) => [400, 700].map((weight) => document.fonts.load(`${style} ${weight} 16px ${FONTS[id].family}`)))).catch(() => []);
  if (!loaded.length || loaded.some((l) => !l.length || l.some((face) => face.status !== 'loaded'))) {
    failed.add(id);
    throw new Error(`no font ${id}`);
  }
  arrived(id);
}

let wanted;
let retry;
let timer;
const stopRetry = () => {
  removeEventListener('online', retry);
  clearTimeout(timer);
};
/** For fonts that are chosen already: resolves once they can be drawn, or can't be had (then a system font stands in, and they
 *  are asked for again later). */
export async function showFonts(ids, wait = 30e3) {
  stopRetry();
  wanted = ids;
  const done = await Promise.allSettled(ids.filter((id) => FACES[id]).map((id) => loadFont(id, ['normal'])));
  if (wanted !== ids || done.every((d) => d.status === 'fulfilled')) return; // (or others were chosen meanwhile)
  addEventListener('online', (retry = () => showFonts(ids)), { once: true });
  timer = setTimeout(showFonts, wait, ids, Math.min(wait * 2, 3600e3)); // (the device may be online, and the server being updated)
}

// The chosen fonts for offline use, in a cache of their own that the service worker looks into (vite.config.js). The page fills
// it itself: on a first visit no service worker is in charge yet.
const KEPT = 'look-fonts';
/** null where there is no such thing (http, some private windows). */
const openCache = async (name) => (typeof caches === 'undefined' ? null : caches.open(name).catch(() => null));
async function keepFile(cache, url) {
  if (await cache?.match(url).catch(() => null)) return;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`no ${url}: ${answer.status}`);
  const body = await answer.blob();
  await cache?.put(url, new Response(body, { headers: { 'Content-Type': 'font/woff2' } })).catch(() => {}); // (storage may be full)
}
const keepLatin = async (id) => {
  const cache = await openCache(KEPT);
  await Promise.all(latin(id).map((f) => keepFile(cache, FILES[f.name])));
};

/** Before a font is chosen: gets its files, so that it also works offline, and resolves once it can be shown. Throws offline if
 *  they were never here. */
export async function prepareFont(id) {
  if (!FACES[id]) return;
  await keepLatin(id);
  await loadFont(id, ['normal', 'italic']);
}

let used = [];
let keeping = Promise.resolve();
/** After fonts were chosen, or none with files any more: what is used stays in the cache, and the rest leaves it. */
export function keepFonts(ids) {
  used = ids.filter((id) => FACES[id]);
  return (keeping = keeping.then(tidy).catch((e) => console.warn('fonts not kept', e)));
}
async function tidy() {
  const cache = await openCache(KEPT);
  if (!cache) return;
  const ids = used;
  const known = new Set(Object.values(FILES).map((url) => new URL(url, location.href).href));
  const registration = await navigator.serviceWorker?.getRegistration();
  const updating = registration?.waiting || registration?.installing; // it may have fetched its own files already (public/push-sw.js)
  for (const { url } of await cache.keys()) {
    if (!ids.some((id) => url.includes(`${FACES[id].files}-`)) || (!known.has(url) && !updating)) await cache.delete(url);
  }
  await Promise.allSettled(ids.map(keepLatin));
  // For an update of the app that has other files: which ones to fetch then. Greek, say, is among them once it was read.
  const settings = await openCache('settings');
  const here = new Set((await cache.keys()).map(({ url }) => url));
  const names = Object.keys(FILES).filter((name) => here.has(new URL(FILES[name], location.href).href));
  if (names.length) await settings?.put('/__fonts', new Response(JSON.stringify(names), { headers: { 'Content-Type': 'application/json' } }));
  else await settings?.delete('/__fonts');
}

async function inlined(name) {
  const answer = await fetch(FILES[name]);
  if (!answer.ok) throw new Error(`no ${name}: ${answer.status}`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:font/woff2;base64,${btoa(text)}`;
}
let last = {};
/** The rules of a font with its files in them, for the frames of modules, which can't fetch from the app: Latin letters, upright.
 *  '' for a font without files. */
export function fontCss(id) {
  if (!FACES[id]) return Promise.resolve('');
  if (last.id === id) return last.css;
  const css = (async () => {
    const faces = facesOf(id).filter((f) => f.style === 'normal' && ['extra', 'latin-ext', 'latin'].includes(f.subset));
    const got = await Promise.allSettled(faces.map(async (f) => ruleOf(id, f, await inlined(f.name))));
    const lost = got.find((g, i) => g.status === 'rejected' && faces[i].subset === 'latin');
    if (lost) throw lost.reason;
    if (got.some((g) => g.status === 'rejected') && last.css === css) last = {}; // offline, without the rarer letters: again next time
    return got.flatMap((g) => g.value ?? []).join('\n');
  })();
  last = { id, css };
  css.catch(() => last.css === css && (last = {}));
  return css;
}
