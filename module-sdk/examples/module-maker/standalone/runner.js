// Runs a made module in the frame of the preview. The frame is empty and has no address of its own, so the package comes as texts (preview/player.js sends them), and each
// script becomes a blob: module here. What it says to the maker besides what every module says to the app is { maker: … }:
//   here -> maker   ready; drawn (its first screen can be seen); failed { text, at }; log { rows, left }; pong; at { at } (another screen); kept { at, scroll, open }
//   maker -> here   run { scripts, styles, pictures, entry, back, words, count }; ping; leave { open }
// and what watch.js says and hears, which is only fetched for that. count: how many marks are in the scripts (code/marks.js), null when nobody wants to see it run.
import { makeLoopGuard } from '../code/loops.js';
import { closeWays } from '../preview/noWayOut.js';
import { errorText, printed } from '../preview/values.js';
import { named, whereIn, wrongImportIn } from '../preview/where.js';

closeWays(globalThis);

const MOST = 200; // rows sent at once: one that logs in a loop would keep the maker busy
const OWN = ['kit.js', 'page.js', 'panel.js', 'block.js', 'action.js', 'project.js', 'words.js'];
const host = parent;
const say = (maker, more) => host.postMessage({ maker, ...more }, '*');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const files = {}; // the address of a blob -> its file
let marked = false;
/** (With marks in the line it isn't where it was in it.) */
function placeIn(stack) {
  const at = whereIn(stack, files, OWN);
  return at && marked ? { file: at.file, line: at.line } : at;
}
let words = {};
let kit = null;

// ---- What goes to the messages ----

let rows = [];
let left = 0; // how many there was no room for
let timer = 0;
function send() {
  timer = 0;
  if (rows.length) say('log', { rows, left });
  rows = [];
  left = 0;
}
function log(row) {
  if (rows.length < MOST) rows.push({ time: Date.now(), ...row });
  else left++;
  timer ||= setTimeout(send, 30);
}
const errorIn = (values) => values.find((v) => v instanceof Error);
const told = (error) => (error?.code === 'endless' && words.endless ? words.endless : named(error instanceof Error ? errorText(error) : printed([error]).text, files));
function logError(error, more) {
  log({ level: 'error', text: told(error), at: placeIn(error?.stack), ...more });
}

for (const level of ['log', 'info', 'debug', 'warn', 'error']) {
  const own = console[level].bind(console);
  console[level] = (...values) => {
    own(...values);
    const error = errorIn(values);
    if (error && values.length === 1) return logError(error, { level: level === 'warn' ? 'warn' : 'error' });
    const { text, more } = printed(values);
    log({ level: level === 'warn' || level === 'error' ? level : 'log', text: named(text, files), more, at: placeIn(error?.stack || new Error().stack) });
    return undefined;
  };
}
addEventListener('error', (e) => {
  // (Something that couldn't be loaded, such as a picture, has no message.)
  // (And a ResizeObserver that has more to do tells it as an error, in all browsers: nothing is wrong, it goes on with the next picture.)
  if (!e.message || e.message.startsWith('ResizeObserver loop')) return;
  const at = files[e.filename] || (OWN.includes(e.filename) ? '' : e.filename);
  logError(e.error || e.message, e.error?.stack ? {} : { at: at ? placeIn(`${at}:${e.lineno}:${e.colno}`) : null });
});
addEventListener('unhandledrejection', (e) => logError(e.reason));
const blocked = new Set();
addEventListener('securitypolicyviolation', (e) => {
  const from = /^https?:/.test(e.blockedURI) ? new URL(e.blockedURI).origin : '';
  if (!from || blocked.has(from)) return;
  blocked.add(from);
  log({ level: 'warn', text: from, site: from });
});

// ---- Pictures of the package ----

// (Code may also put 'pictures/cat.webp' in an <img> of its own, which has no address here.)
function showPictures(pictures) {
  if (!Object.keys(pictures).length) return;
  const find = (img) => {
    const src = pictures[(img.getAttribute('src') || '').replace(/^\.\//, '')];
    if (src) img.src = src;
  };
  new MutationObserver((changes) => {
    for (const { type, target, addedNodes } of changes) {
      if (type === 'attributes') find(target);
      else for (const node of addedNodes) if (node.nodeType === 1) [...(node.matches('img') ? [node] : []), ...node.querySelectorAll('img')].forEach(find);
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
}

// ---- Seeing it run ----

/** (It lies beside this file. Said like this, as Vite would take a new URL() for a file to put in here. Without it the module runs all the same.) */
const fetchWatch = () => import(/* @vite-ignore */ import.meta.url.replace('runner.js', 'watch.js')).catch(() => null);
/** The marks in the scripts call these. */
async function trace(count) {
  marked = true;
  const made = (await fetchWatch())?.makeTrace({ count, say });
  globalThis.__at = made?.at ?? (() => {});
  globalThis.__saw = made?.saw ?? ((site, value) => value);
  globalThis.__on = made?.on ?? ((site, fn) => fn);
  if (made) for (const what of ['click', 'keydown']) addEventListener(what, made.press, true);
}

// ---- Running ----

async function run({ scripts, styles, pictures, entry, back, lang, title, count }) {
  document.documentElement.lang = lang;
  document.title = title;
  for (const css of styles) document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  globalThis.__loop = makeLoopGuard();
  globalThis.__files = pictures;
  showPictures(pictures);
  if (count != null) await trace(count);
  const urls = {};
  for (const { path, parts } of scripts) {
    const code = parts.map((part) => (typeof part === 'string' ? part : urls[part.importOf])).join('');
    urls[path] = URL.createObjectURL(new Blob([code, `\n//# sourceURL=${path}`], { type: 'text/javascript' }));
    files[urls[path]] = path;
  }
  try {
    kit = await import(/* @vite-ignore */ urls['kit.js']);
    await import(/* @vite-ignore */ urls[entry]);
  } catch (error) {
    const wrong = wrongImportIn(told(error), scripts, OWN);
    const what = { text: wrong && words.missing ? words.missing.replace('{name}', wrong.name).replace('{file}', wrong.from) : told(error), at: wrong?.at || placeIn(error?.stack) };
    log({ level: 'error', ...what });
    send();
    return say('failed', what);
  }
  // Until its first screen is there. (A menu action without a screen has none, and one that waits for its data shows that.)
  for (let n = 0; n < 250 && !kit.screen(); n++) await wait(20);
  if (back) goBackTo(back);
  watchScreens();
  // (Drawn once it had a frame for it; in a page that can't be seen there are none.)
  await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), wait(120)]);
  return say('drawn');
}

// ---- Where it was ----

// The screens that are open, one over the other. The kit only tells the one on top, so this looks each time that another is put on the page.
let path = [];
function look() {
  const name = kit.screen();
  const given = kit.given();
  if (!name || (path.at(-1)?.name === name && path.at(-1).given === given)) return;
  const before = path.at(-2);
  if (before?.name === name && before.given === given) path.pop();
  else path.push({ name, given });
  say('at', { at: whereNow() });
}
const whereNow = () => path.map(({ name, given }) => ({ name, given: placeOf(given) }));
function watchScreens() {
  look();
  const main = document.querySelector('main');
  if (main) new MutationObserver(look).observe(main, { childList: true });
}
/** A thing of the module's data is another object after a new start: so where it is, too. */
function placeOf(given) {
  if (!given || typeof given !== 'object') return { value: given };
  for (const list of Object.keys(kit.data)) {
    const at = Array.isArray(kit.data[list]) ? kit.data[list].indexOf(given) : -1;
    if (at >= 0) return { list, at, id: given.id };
  }
  return { value: kit.plain(given) };
}
function findPlace({ list, at, id, value }) {
  if (!list) return value;
  const all = kit.data[list];
  return Array.isArray(all) ? (all.find((one) => id != null && one?.id === id) ?? all[at]) : undefined;
}
function goBackTo({ at = [], open = {}, scroll = 0 }) {
  try {
    for (const [name, value] of Object.entries(open)) if (name in kit.data && typeof kit.data[name] === typeof value) kit.data[name] = value;
    look();
    for (const { name, given } of at.slice(1)) {
      const thing = findPlace(given);
      if (thing === undefined && (given.list || given.value !== undefined)) break; // (it is gone: no further than this)
      kit.go(name, thing);
      look();
    }
  } catch {
    return; // (a screen that isn't there any more)
  }
  if (scroll) requestAnimationFrame(() => (document.scrollingElement.scrollTop = scroll));
}
/** Before the frame goes: what it keeps is sent, and where it was is told. */
function leaving({ open = [] }) {
  let kept = {};
  try {
    dispatchEvent(new Event('pagehide'));
    dispatchEvent(new Event('pageshow'));
    if (kit) kept = { at: whereNow(), open: Object.fromEntries(open.filter((name) => name in kit.data).map((name) => [name, kit.plain(kit.data[name])])), scroll: document.scrollingElement.scrollTop };
  } catch (error) {
    console.error(error);
  }
  say('kept', kept);
}

// ---- Its data ----

const ASKS = ['data', 'get', 'set', 'reset'];
let seen = null;
async function onAsk(maker, more) {
  seen ||= fetchWatch().then((watch) => watch?.watchData({ kit, say }));
  (await seen)?.[maker](more);
}

addEventListener('message', (e) => {
  if (e.source !== host || !e.data?.maker) return;
  const { maker, ...more } = e.data;
  if (maker === 'run') {
    words = more.words || {};
    run(more);
  } else if (maker === 'ping') say('pong');
  else if (maker === 'leave') leaving(more);
  else if (ASKS.includes(maker)) onAsk(maker, more);
});
say('ready');
