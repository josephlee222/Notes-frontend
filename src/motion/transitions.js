import { flushSync } from 'react-dom';

/**
 * Page and list transitions, built on the View Transitions API.
 *
 * Kinds (the CSS for each lives in motion.css, keyed on html[data-vt=<kind>]):
 *   open / close            container transform: a note card (or row, or the FAB) grows into the editor and back
 *   forward / back          shared axis X: deeper into a hierarchy and back out
 *   fade                    fade through: switching between top-level sections
 *   pane-open / pane-close  list-detail on wide screens: the editor pane slides in beside the list, or out
 *   pane-switch             list-detail: only the editor pane fades through to another note
 *   panel                   a side panel opening beside the page (the docked Labels panel)
 *   language                the whole app drawn again in another language: a plain cross-fade
 *   theme                   the same for other colours, shorter, and a press ends it. For one press (light or dark), not while a
 *                           colour is being dragged
 *   list                    rows moving inside a list (the notes list has something calmer of its own, see glide.js)
 *
 * Only elements that take part get a view-transition-name, and only for that transition, so the
 * browser never snapshots dozens of cards it doesn't move. Static names exist for three elements
 * that must stay put or move on their own: the rail, the phone top bar and the editor pane.
 */

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => !!mq?.matches;
// Small in-page animations (Web Animations API): everywhere unless the user asked for less motion.
export const canAnimate = () => typeof Element !== 'undefined' && !!Element.prototype.animate && !reducedMotion();
export const canTransition = () => typeof document !== 'undefined' && !!document.startViewTransition && !reducedMotion();

/** What an element scrolls in: the page's own body, or the window's. */
export const scrollerOf = (el) => {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.scrollingElement;
};

// Longest wait for the new page before the browser takes its picture, so a slow page can't hang a tap.
const MAX_WAIT = 400;
const MAX_HOLD = 300;
const MAX_SAVE = 150;

let active = 0;
export const transitionActive = () => active > 0;

// ---- Waiting for the new page ----

let pendingLocation = null;
const here = () => ({ path: location.pathname, idx: history.state?.idx ?? 0, key: history.state?.key ?? 'default' });
let current = typeof location !== 'undefined' ? here() : { path: '/', idx: 0, key: 'default' };

// Scroll positions per history entry, put back as soon as a page comes back (before the transition
// takes its picture), so a closing note finds its card where it was and the list doesn't jump later.
// Pages scroll the window on phones and their own body in the rail layout (see Page.jsx).
const scrolls = new Map(); // history key -> { window, page }
const pageBody = () => document.querySelector('#page-scroll [data-page-body]');
if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual';
  document.addEventListener(
    'scroll',
    (e) => {
      const t = e.target;
      const which = t === document ? 'window' : t.matches?.('#page-scroll [data-page-body]') ? 'page' : null;
      if (!which) return;
      const y = which === 'window' ? window.scrollY : t.scrollTop;
      const prev = scrolls.get(current.key);
      scrolls.delete(current.key); // re-insert so the map stays in visit order
      scrolls.set(current.key, { ...prev, [which]: y });
      if (scrolls.size > 100) scrolls.delete(scrolls.keys().next().value); // forget the oldest entries
    },
    { capture: true, passive: true },
  );
}
function restoreScroll(key) {
  const s = scrolls.get(key);
  if (s.window != null) window.scrollTo(0, s.window);
  const body = pageBody();
  if (s.page != null && body) body.scrollTop = s.page;
}

/** The page at this entry of the history (its key) starts at the top the next time. */
export const forgetScroll = (key) => scrolls.delete(key);

function startAtTop() {
  if (window.scrollY) window.scrollTo(0, 0);
  const body = pageBody();
  if (body?.scrollTop) body.scrollTop = 0;
}

/** Called by the shell once a new route has been committed to the DOM (from a layout effect). */
export function notifyLocationChanged(pop = false) {
  const from = current.path;
  current = here();
  if (pop && scrolls.has(current.key)) restoreScroll(current.key);
  // A new page starts at the top; without this a note opened from a scrolled list kept the list's
  // offset (or the bottom, when the note is shorter), and a list that was never scrolled that of the
  // note closed over it. In the split layout the list keeps its place.
  else if (current.path !== from && !isSplit(current.path) && !isSplit(from)) startAtTop();
  const r = pendingLocation;
  pendingLocation = null;
  r?.();
}

// A page whose content isn't on screen yet on its first render (data still loading) holds the
// transition, so the browser doesn't capture an empty page. Holds end on their own after `max` ms
// (MAX_HOLD by default; a page whose code is still downloading may ask for longer, see lazyPage).
let holds = 0;
let holdUntil = 0;
let holdWaiters = [];
const releaseWaiters = () => holdWaiters.splice(0).forEach((r) => r());
export function holdTransition(max = MAX_HOLD) {
  if (!active) return () => {};
  holds++;
  holdUntil = Math.max(holdUntil, performance.now() + max);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds--;
    if (!holds) {
      holdUntil = 0;
      releaseWaiters();
    }
  };
}
const settled = () =>
  holds
    ? new Promise((resolve) => {
        holdWaiters.push(resolve);
        setTimeout(releaseWaiters, Math.max(0, holdUntil - performance.now()));
      })
    : Promise.resolve();

// What is done before the page is left: text that was just typed gets stored, so that the list it goes back to has it in
// its first frame. (Never waited for long: it gets stored after that just as well.)
let beforeLeaving = async () => {};
const readyToLeave = () => Promise.race([beforeLeaving(), new Promise((resolve) => setTimeout(resolve, MAX_SAVE))]);

// ---- Shared elements ----

// Cards and pages that can morph into each other carry these attributes (see noteVtProps).
const NOTE = 'data-vt-note';
const ROLE = 'data-vt-role';
/** Props for an element that stands for a note: role 'card' in lists, 'page' for the editor. */
export const noteVtProps = (id, role = 'card') => ({ [NOTE]: id, [ROLE]: role });

const named = new Set();
function setName(el, name, cls) {
  if (!el) return;
  el.style.viewTransitionName = name;
  if (cls) el.style.viewTransitionClass = cls;
  named.add(el);
}
function clearNames() {
  for (const el of named) {
    el.style.viewTransitionName = '';
    el.style.viewTransitionClass = '';
  }
  named.clear();
}
const onScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};
const findNote = (id, role) =>
  id == null ? null : [...document.querySelectorAll(`[${NOTE}="${CSS.escape(String(id))}"][${ROLE}="${role}"]`)].find(onScreen) || null;

// Each kind's shared element: where it starts (old page) and where it ends (new page).
const ROLES = { open: ['card', 'page'], close: ['page', 'card'] };

// ---- Running a transition ----

function run(kind, update) {
  const root = document.documentElement;
  root.dataset.vt = kind;
  active++;
  const vt = document.startViewTransition(update);
  vt.ready.catch(() => {});
  vt.finished.catch(() => {}).finally(() => {
    clearNames();
    active--;
    if (!active) delete root.dataset.vt;
  });
  return vt;
}

/**
 * Run a navigation inside a view transition.
 * opts.note: the note id whose card and editor morph into each other (open / close)
 * opts.from: the element to grow from instead of the note's card (a task row, the FAB)
 */
export function navTransition(kind, navigate, opts = {}) {
  if (!canTransition() || active) {
    navigate();
    return;
  }
  const [fromRole, toRole] = ROLES[kind] || [];
  if (opts.note != null && fromRole) setName(opts.from || findNote(opts.note, fromRole), 'shared-note', 'note');
  run(
    kind,
    () =>
      new Promise((resolve) => {
        // The old page has been captured: its names are no longer needed, and the new page reuses them.
        clearNames();
        readyToLeave().then(() => {
          pendingLocation = () =>
            settled().then(() => {
              if (opts.note != null && toRole) setName(findNote(opts.note, toRole), 'shared-note', 'note');
              resolve();
            });
          navigate();
          // Never hang if the route didn't change; a page that asked for a longer hold still gets it.
          setTimeout(() => settled().then(resolve), MAX_WAIT);
        });
      }),
  );
}

// Cards on screen get their own names so the browser can move each one to its new place.
function nameCards() {
  let n = 0;
  for (const el of document.querySelectorAll(`[${ROLE}="card"]`)) {
    if (n >= 40) break;
    if (!el.style.viewTransitionName && onScreen(el)) {
      setName(el, `note-${el.getAttribute(NOTE)}`, 'note');
      n++;
    }
  }
}

/** Animate a synchronous React state change in a list of rows (insert, remove, reorder). */
export function listTransition(update) {
  if (!canTransition() || active || document.visibilityState !== 'visible') {
    update();
    return;
  }
  nameCards();
  run('list', () => {
    flushSync(update);
    nameCards();
  });
}

// Until a transition is over, the browser gives each press to the page as a whole, and nothing happens. Those who compare
// colours press again at once: then it ends, and the press goes to what is there.
let listening;
function passPresses(vt) {
  const root = document.documentElement;
  listening?.abort();
  const here = (listening = new AbortController());
  const over = vt.finished.catch(() => {});
  let pressed = null;
  const down = (e) => {
    pressed = e;
    vt.skipTransition();
  };
  const under = (e) => document.elementFromPoint(e.clientX, e.clientY);
  const click = (e) => {
    if (!pressed) return; // (the one that began it is still on its way up here)
    here.abort();
    if (e.target !== root) return;
    over.then(() => {
      // (Let go over something else, it is for what holds both, like any click.)
      let to = under(pressed);
      while (to && !to.contains(under(e))) to = to.parentElement;
      to?.dispatchEvent(new MouseEvent('click', e));
    });
  };
  root.addEventListener('pointerdown', down, { signal: here.signal });
  root.addEventListener('click', click, { signal: here.signal });
  over.then(() => pressed || here.abort());
}

/**
 * Animate a layout change (a side panel opening) as one move instead of relaying out every frame.
 * names: [[view-transition-name, selector]] given to those elements before and after the change.
 */
export function layoutTransition(kind, update, names = []) {
  if (!canTransition() || active) {
    update();
    return;
  }
  const nameAll = () => names.forEach(([n, sel]) => setName(document.querySelector(sel), n));
  nameAll();
  const vt = run(kind, () => {
    flushSync(update);
    clearNames();
    nameAll();
  });
  if (kind === 'theme') passPresses(vt);
}

// ---- System back and forward ----

// The app tells us how a path is laid out (list and editor side by side or not) and how to store what is typed, see App.
let isSplit = () => false;
export function configureTransitions(opts) {
  if (opts.isSplit) isSplit = opts.isSplit;
  if (opts.beforeLeaving) beforeLeaving = opts.beforeLeaving;
}

const noteId = (path) => (path.startsWith('/note/') ? decodeURIComponent(path.slice(6)) : null);

// Which transition a history step gets, from where we are to where history went.
export function kindFor(from, to, back) {
  const a = isSplit(from);
  const b = isSplit(to);
  if (a && b) return { kind: 'pane-switch' };
  if (!a && b) return { kind: 'pane-open' };
  if (a && !b) return { kind: to === '/' ? 'pane-close' : 'fade' };
  const fromNote = noteId(from);
  const toNote = noteId(to);
  if (fromNote && !toNote) return { kind: 'close', opts: { note: fromNote } };
  if (!fromNote && toNote) return { kind: 'open', opts: { note: toNote } };
  return { kind: back ? 'back' : 'forward' };
}

const replayed = new WeakSet();
let uaTransition = false;
/** True when the browser itself animated the last history step (iOS edge swipe). */
export const browserAnimatedLastPop = () => uaTransition;

// The back gesture and browser buttons get the same motion as the on-screen Back button. This listener
// runs after backstack.js (overlays) and before React Router: it holds the pop, starts the transition
// once the old page is captured, then hands the same pop to the router. Without a transition, going back from a note
// still waits for its text to be stored.
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    if (replayed.has(e)) return;
    uaTransition = !!e.hasUAVisualTransition;
    const to = location.pathname;
    if (uaTransition || active || to === current.path) return;
    const replay = () => {
      const again = new PopStateEvent('popstate', { state: history.state });
      replayed.add(again);
      window.dispatchEvent(again);
    };
    if (!canTransition()) {
      if (!noteId(current.path)) return;
      e.stopImmediatePropagation();
      readyToLeave().then(replay);
      return;
    }
    const idx = history.state?.idx ?? 0;
    const { kind, opts } = kindFor(current.path, to, idx < current.idx);
    e.stopImmediatePropagation();
    navTransition(kind, replay, opts);
  });
}
