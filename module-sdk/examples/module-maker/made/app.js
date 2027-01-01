// Runs a made module: start(project, 'page') says hello to the app, reads the data, draws the first screen and keeps it right.
import BACK from 'notes-kit/icons/ArrowBack';
import { bar as appBar, context, fitHeight, notes, onContext, ui } from 'notes-sdk';
import { atMost, button, el, enter, makeNotice, oncePerFrame, retrying, start as begin, t as own, trouble } from 'notes-kit';
import { begin as beginData, canChange, data, isThere, load, onData, onDay, plain, problems, readAgain, takeBlock } from './data.js';
import { now } from './now.js';
import { outline } from './parts/tools.js';
import { makeScreen } from './screen.js';
import { t } from './texts.js';
import { fail, handlers, isSeen, names, onWhen, run, when } from './when.js';
import { wordsIn } from './words.js';

let project = { data: {}, screens: {}, places: {} };
let place = '';
let slot = '';
let granted = [];
let root = null;
let draw = () => {};
let opened = false; // whether the first screen shows, and the module has heard of it
let once = false; // a menu action that shows nothing: it does its work once, also when that changes the note
const waiting = []; // what has to wait for that
const stack = []; // the screens that are open, the one that shows last: { name, given, screen, scroll }
const set = new Map(); // part -> what the code said about it: { hidden, disabled, props }
const made = new Map(); // part -> its instances on the page (several in a list)

// ---- Parts, from the code ----

const allParts = (parts = []) => parts.flatMap((part) => [part, ...allParts(part.parts)]);
const everyPart = () => Object.values(project.screens).flatMap(({ parts }) => allParts(parts));
/** What made a part that is on the page (of several in a list the first). */
const viewOf = (name) => [...(made.get(name) || [])][0]?.view;
const known = () => Object.values(project.screens).flatMap((screen) => [...allParts(screen.parts), ...(screen.bar || [])].map((part) => part.name));
const say = (name, what) => {
  set.set(name, { ...set.get(name), ...what });
  draw();
};
/**
 * A part of the screen, by its name: part('add').hide(). What can be set here stays until it is set again:
 *   show(), hide(), enable(), disable()
 *   set({ text: 'Hello' })    any of its properties, as they are called in the guide
 *   value     what is filled in, also to change it; focus() puts the cursor there
 *   node      its element on the page, to draw in yourself (null until it is there)
 *   start(), pause(), reset()   what a timer does; open() shows a tab. A part that can't do it says so
 */
export function part(name) {
  if (root && !known().includes(name)) throw new Error(`There is no part called "${name}"`);
  const view = () => viewOf(name);
  return {
    name,
    show: () => say(name, { hidden: false }),
    hide: () => say(name, { hidden: true }),
    enable: () => say(name, { disabled: false }),
    disable: () => say(name, { disabled: true }),
    set: (props) => say(name, { props: { ...set.get(name)?.props, ...props } }),
    get node() {
      return view()?.el || null;
    },
    get value() {
      return view()?.value;
    },
    set value(value) {
      const it = view();
      if (it && 'value' in it) it.value = value;
      draw();
    },
    focus() {
      if (!opened) return void waiting.push(() => part(name).focus());
      // (At once: what was changed just now may be what makes it show, and a phone opens its keyboard only right after a press.)
      update();
      view()?.focus?.();
      if (slot === 'note_action') beginAt(view()?.el);
    },
    start: () => act(name, 'start'),
    pause: () => act(name, 'pause'),
    reset: () => act(name, 'reset'),
    open: () => act(name, 'open'),
  };
}
const NO_SUCH = { start: "isn't a timer", pause: "isn't a timer", reset: "isn't a timer", open: "isn't a tab" };
/** What some parts can do besides: it is in `does` of what makes the part, or of the one around it, which is told its name then (tabs open one of theirs). */
function act(name, what) {
  if (!opened) return void waiting.push(() => act(name, what));
  update(); // (what was changed just now may be what makes it show)
  const own = viewOf(name);
  const outer = viewOf(everyPart().find(({ parts = [] }) => parts.some((one) => one.name === name))?.name);
  if (own?.does?.[what]) own.does[what]();
  else if (outer?.does?.[what]) outer.does[what](name);
  else if (own) throw new Error(`"${name}" ${NO_SUCH[what]}, so ${what}() does nothing`);
  else console.warn(`"${name}" isn't on the screen that shows, so ${what}() does nothing`);
  draw();
  return undefined;
}
/** The window of a menu action isn't open yet when its code begins, and then nothing can have the focus: the SDK gives it to what is marked once it is. */
function beginAt(node) {
  const field = node?.matches('button') ? node : node?.querySelector('input:checked') || node?.querySelector('input, textarea, select, button');
  root.querySelectorAll('[data-focus]').forEach((other) => other.removeAttribute('data-focus'));
  field?.setAttribute('data-focus', '');
}

/** Runs the code for a part, with the thing it is about. given() is there what the screen of the part was opened with (until the code waits for something): a picture may come,
 *  or a time be up, when another one shows. */
function runFor(scope, list, ...told) {
  const [top, was] = [stack.at(-1), now.given];
  now.given = scope?.given;
  void run(list, ...told, scope?.item, scope?.index);
  now.given = top === stack.at(-1) ? was : stack.at(-1).given; // (the code may have opened another one)
}
const world = {
  data,
  canChange,
  isThere,
  file: (path) => project.files?.[path] || path,
  changed: (name) => set.get(name),
  listens: (name) => handlers('pressed', name).length > 0,
  press(one, event, scope) {
    const own = handlers('pressed', one.name);
    // (A note opens, unless the module has something else to do with it.)
    if (one.type === 'notes' && !own.length && !one.props?.opens) return run([() => ui.openNote(scope.item.id)]);
    return run(own, scope?.item, scope?.index, event);
  },
  edited: (one, value, scope) => runFor(scope, handlers('edited', one.name), value),
  // (Found while the first screen is drawn, such as a time that was up before the module was opened again: the code for when it opens comes first.)
  happened(one, kind, given, scope) {
    if (!opened) return void waiting.push(() => world.happened(one, kind, given, scope));
    return runFor(scope, handlers(kind, one.name), ...given);
  },
  open: (screen, given) => go(screen, given),
  notes: (query) => findNotes(query),
  made: (name, instance) => (made.get(name) || made.set(name, new Set()).get(name)).add(instance),
  gone: (name, instance) => made.get(name)?.delete(instance),
};

// ---- Screens ----

/** Open another screen: go('book', book). What it brings along is `given` there, in the sums of its parts too. */
export function go(name, given) {
  if (!Object.hasOwn(project.screens, name)) throw new Error(`There is no screen called "${name}"`);
  if (!opened) return void waiting.push(() => go(name, given));
  const top = stack.at(-1);
  if (top) top.scroll = document.scrollingElement.scrollTop;
  stack.push({ name, given });
  show(1);
  if (once) {
    isSeen(true);
    fitHeight();
  }
  run([...handlers('opens', name)], given);
  return undefined;
}
/** Go back to the screen before this one. On the first one it does nothing, or closes a side panel or a dialog. */
export function back() {
  if (stack.length < (once ? 3 : 2)) return void (slot === 'page' || slot === 'codeblock' || ui.close());
  stack.pop().screen?.remove();
  show(-1);
}
/** The name of the screen that shows. */
export const screen = () => stack.at(-1)?.name || '';

function show(way) {
  const top = stack.at(-1);
  now.given = top.given;
  now.screen = top.name;
  top.screen ||= makeScreen(project.screens[top.name].parts, world, { given: top.given });
  root.replaceChildren(top.screen.el);
  update();
  if (way) {
    enter(top.screen.el, { way });
    document.scrollingElement.scrollTop = way < 0 ? top.scroll || 0 : 0;
  }
}
/** Everything as it should be now. Blocks and sums that go wrong leave the rest of the screen alone. */
function update() {
  const top = stack.at(-1);
  if (!top) return;
  try {
    top.screen.update();
  } catch (error) {
    console.error(error);
  }
  head(top);
}

let notice = null;
let line = null;
let more = {}; // what the code wants in the bar
/** The bar of the app, as in the SDK. What bar.set() gives here goes over what the screen has there itself, until it is given something else: bar.set({}) is only that again. */
export const bar = Object.defineProperties({}, {
  ...Object.getOwnPropertyDescriptors(appBar),
  set: {
    enumerable: true,
    value(what) {
      more = what || {};
      draw();
    },
  },
});
function head({ name }) {
  const { title, bar: buttons = [], search, searchHint, wide } = project.screens[name];
  document.body.dataset.wide = String(!!wide);
  const error = problems.storage || problems.block;
  notice.show(error ? trouble(error) : '');
  // (As the code set them, as with the parts.)
  const shown = buttons.filter((b) => !set.get(b.name)?.hidden).map((b) => ({ ...b, ...set.get(b.name)?.props, name: b.name, disabled: !!set.get(b.name)?.disabled }));
  const press = (b) => {
    const done = run(handlers('pressed', b.name));
    if (b.opens) Promise.resolve(done).then(() => go(b.opens));
  };
  const words = title ? t(title) : '';
  if (slot === 'page' && appBar.here) {
    appBar.set({
      title: words || undefined,
      depth: stack.length - 1,
      back,
      search: search ? { value: String(data[search] ?? ''), placeholder: searchHint ? t(searchHint) : own('Search'), onInput: (text) => (data[search] = text) } : undefined,
      actions: shown.slice(0, 6).map((b) => ({ id: b.name, icon: outline(b.icon), label: t(b.label), disabled: b.disabled, onPress: () => press(b) })),
      ...more,
    });
    return;
  }
  // (Elsewhere there is no bar: a line over the screen, when there is something to put in it.)
  const key = JSON.stringify([stack.length, words, shown.map((b) => [b.name, t(b.label), outline(b.icon), b.disabled])]);
  line.hidden = stack.length < 2 && !shown.length && !(words && slot === 'page');
  if (line.dataset.key === key) return;
  line.dataset.key = key;
  line.replaceChildren(
    ...[
      stack.length > 1 && button(own('Back'), { icon: BACK, round: true, onclick: back }),
      el('h1', null, words),
      ...shown.map((b) => button(t(b.label), { icon: outline(b.icon), round: true, disabled: b.disabled, onclick: () => press(b) })),
    ].filter(Boolean),
  );
}

// ---- Notes ----

const found = new Map(); // what was asked for -> { notes, ready, error, load }
const may = (permission) => granted.includes(permission);
function findNotes({ label, query, nested, limit }) {
  const key = JSON.stringify([label, query, nested, limit]);
  let it = found.get(key);
  if (!it) {
    // (A search as it is typed: the ones before it aren't asked for again.)
    if (found.size > 20) for (const [old] of found) if (found.size > 10) found.delete(old);
    it = { notes: [...found.values()].at(-1)?.notes || [], ready: false, error: '' };
    it.load = retrying(async () => {
      ({ notes: it.notes } = await notes.list({ ...(label && { label, nested }), ...(query && { query }), limit }));
      it.ready = true;
    }, { onChange: () => ((it.error = it.load.error ? trouble(it.load.error) : ''), draw()) });
    found.set(key, it);
    it.load();
  }
  return it;
}
const refind = atMost(() => found.forEach((it, key) => (visible(key) ? it.load() : found.delete(key))), 3_000);
const visible = (key) => [...found.keys()].at(-1) === key || found.size < 6;

let noteStamp = '';
async function readNote() {
  const at = context().note;
  const stamp = at ? `${at.id} ${at.updated_at}` : '';
  if (stamp === noteStamp) return;
  noteStamp = stamp;
  if (!at) return void (now.note = undefined);
  // (A locked one can't be read by any module. That is nothing that went wrong: note().locked says so.)
  const note = may('notes.read') ? await notes.get(at.id).catch((e) => (e.code === 'locked' ? { ...at, title: null, content: '', locked: true } : (fail(e), null))) : at;
  if (noteStamp !== stamp) return; // (another one by now)
  if (!note) {
    // (Nothing, and not a note without its text: who adds a line to it would write over all of it. An older text may stay, changing that is a conflict.)
    noteStamp = '';
    if (now.note?.id !== at.id) now.note = undefined;
    return draw();
  }
  now.note = note;
  draw();
  if (opened && !once) run(handlers('noteChange'), now.note);
}
/** The note beside the side panel, or whose menu it was, with its text: note().title. Nothing elsewhere. */
export const note = () => now.note;
/** What go() brought along to this screen. */
export const given = () => now.given;

// ---- Changes ----

const before = new Map(); // what data was, for when.changes
function remember() {
  for (const name of names('changes')) if (!before.has(name)) before.set(name, plain(data[name]));
}
let rounds = 0;
function told(changed) {
  draw();
  if (!opened) return undefined; // (being read isn't a change)
  const after = new Set(changed);
  for (const name of names('changes')) {
    if (!after.has(name)) continue;
    const was = before.get(name);
    const is = plain(data[name]);
    if (JSON.stringify(was) === JSON.stringify(is)) continue;
    before.set(name, is);
    // (One that changes what it listens to would go on for ever.)
    if (++rounds > 200) return void fail(new Error(`when.changes('${name}') changes "${name}" itself, round and round`));
    run(handlers('changes', name), data[name], was);
  }
  if (rounds) setTimeout(() => (rounds = 0));
  return undefined;
}

/**
 * Begin: start(project, 'page'). project is what project.js holds; place is one of its places: 'page', 'panel', 'block' or 'action'.
 */
export async function start(what, where) {
  project = { data: {}, words: {}, screens: {}, places: {}, ...what };
  place = where;
  beginData(project.data);
  // (A language that the module has words for also gets the ones of the parts themselves.)
  const texts = Object.fromEntries(Object.entries({ ...project.words, [project.language || 'en']: project.words[project.language || 'en'] || {} }).map(([id, words]) => [id, { ...wordsIn(id), ...words }]));
  root = el('main');
  line = el('div', { class: 'line', hidden: true });
  notice = makeNotice();
  return begin({ title: project.title, texts, run: open });
}

async function open(hello) {
  ({ granted } = hello);
  slot = hello.slot?.type || 'page';
  document.body.dataset.slot = slot;
  document.body.append(line, notice.el, root);
  const [first] = project.places[place] || Object.keys(project.screens);
  once = slot === 'note_action' && !project.screens[first]?.parts?.length;
  if (once) startUnseen();
  draw = oncePerFrame(update);
  onData(told);
  if (handlers('newDay').length) onDay((day, last) => run(handlers('newDay'), day, last));
  const isBlock = slot === 'codeblock';
  onContext(({ code }) => {
    if (isBlock) takeBlock(code);
    else if (opened) readNote().catch(fail);
    draw();
  });
  // What is kept is mostly here before anyone could see that something is missing; else the screen waits for it, and doesn't jump.
  let slow = false;
  const loading = Promise.all([load({ isBlock, told: () => (opened ? draw() : slow && showWaiting()) }), isBlock ? null : readNote().catch(fail)]);
  slow = await Promise.race([loading.then(() => false), new Promise((done) => setTimeout(done, 300, true))]);
  if (slow) {
    showWaiting();
    await loading;
  }
  remember();
  stack.push({ name: first });
  show(0);
  opened = true;
  ticks();
  if (!isBlock && !once) readNote().catch(fail); // (another one may have been opened while it waited, or it couldn't be read)
  onWhen((kind) => (kind === 'every' ? ticks() : kind === 'changes' && remember()));
  if (may('events')) notes.onChange((changes) => (refind(), run(handlers('notesChange'), changes)));
  const done = Promise.all([run(handlers('opens', '')), run(handlers('opens', first)), now.note && run(handlers('noteChange'), now.note)]);
  waiting.splice(0).forEach((fn) => fn());
  if (slot !== 'note_action') return;
  // A menu action with nothing on its screen does its work and is gone; one with something opens in a dialog.
  if (!once) fitHeight();
  else {
    await done;
    setTimeout(() => stack.length === 1 && !document.querySelector('dialog[open]') && ui.close(), 50);
  }
}

/** A menu action with nothing on its screen: the app shows its page only once it asks something, or opens a screen. What it says for a moment is said by the app. */
function startUnseen() {
  isSeen(false);
  document.body.dataset.once = '';
  document.documentElement.style.overflowY = 'hidden'; // (as fitHeight() does: a question is to be as tall as it needs to be)
  const watch = new MutationObserver(() => {
    if (!document.querySelector('dialog[open]')) return;
    watch.disconnect();
    fitHeight();
  });
  watch.observe(document.body, { childList: true, subtree: true });
}

/** Instead of the screen, for as long as what is kept can't be read: with the data as it is at first, people would think that theirs is gone. */
function showWaiting(error = problems.storage) {
  const again = () => (showWaiting(null), readAgain());
  const spinner = () => el('div', { class: 'spinner loading', role: 'progressbar', 'aria-label': own('Loading') });
  root.replaceChildren(error ? el('div', { class: 'message unread', role: 'status' }, el('p', null, trouble(error, own("Couldn't load this. Try again."))), button(own('Try again'), { onclick: again })) : spinner());
  // (Nobody would see what a menu action is waiting for.)
  if (error && slot === 'note_action') fitHeight();
}

const ticking = new Set();
function ticks() {
  for (const fn of handlers('every')) {
    if (ticking.has(fn)) continue;
    ticking.add(fn);
    const timer = setInterval(() => {
      if (!handlers('every').includes(fn)) return void (clearInterval(timer), ticking.delete(fn));
      if (document.visibilityState === 'visible') run([fn]);
    }, fn.seconds * 1000);
  }
}
export { when };
