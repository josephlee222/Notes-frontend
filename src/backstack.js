// Android-style back: the back gesture (or browser back) closes the topmost overlay first —
// drawers, dialogs, menus and bottom sheets (any MUI modal), plus selection mode and search —
// instead of leaving the screen or closing the installed app.
//
// Each open overlay gets its own history entry with the same URL. Back pops that entry and we
// close the overlay, hiding the popstate from React Router. When an overlay is closed some other
// way, its entry is left in place and marked dead; going back through a dead entry is skipped, and what opens next
// takes it over, so opening and closing doesn't fill the history (browsers keep 50 entries, then the pages before go).
import { useEffect } from 'react';
import { cameTo, leave, overlaysUnder, usableOnTop, wrote } from './trail';
import { useLatest } from './useLatest';

const stack = []; // { id, close, viaBack }
const dead = new Map(); // id -> href of the entry
let seq = 0;
let last = history.state;
let page = { state: history.state, href: location.href }; // the page the router shows, under any overlays

const LOAD = `${Date.now().toString(36)}-`; // the entries of this page load begin with it
const newId = () => `${LOAD}${++seq}`;

const entryNow = () => ({ key: history.state?.key, overlay: history.state?.__overlay, path: location.pathname, search: location.search });
wrote(entryNow());

for (const m of ['pushState', 'replaceState']) {
  const orig = history[m].bind(history);
  history[m] = (state, ...rest) => {
    if (m === 'pushState' && !state?.__overlay) leave();
    orig(state, ...rest);
    last = history.state;
    if (!last?.__overlay) page = { state: last, href: location.href };
    wrote(entryNow(), m === 'pushState');
  };
}

// An overlay entry left over from before a reload has nothing to close: treat it as dead. There may be more of them under
// it, so this looks at each one that comes up.
const lookAt = (id) => id && !id.startsWith(LOAD) && dead.set(id, location.href);
lookAt(history.state?.__overlay);

/** The id of an entry that nothing is open for, so that the next can have it, or nothing. */
const spare = () => usableOnTop((id) => dead.get(id) === location.href);

/** Back calls close() from now on, instead of leaving the page. Returns the entry, for closedElsewhere(). */
export function open(close) {
  const left = spare();
  const entry = { id: left || newId(), close, viaBack: false, href: location.href };
  if (left) dead.delete(left);
  else {
    try {
      history.pushState({ ...history.state, __overlay: entry.id }, '');
    } catch {
      return entry; // (Safari takes no more than 100 in 10 seconds. Back leaves the page then.)
    }
  }
  stack.push(entry);
  return entry;
}

// Chrome's Back goes past every entry that a page added without the person having done something since the last Back, and
// so out of the app. What is done inside a module's frame shows only in userActivation, and that lasts up to 5 seconds: it
// may be from before that Back, unless the module says when it was.
const LASTS = 5000;
let backAt = 0;
let usedAt = 0;
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => (usedAt = Date.now()), true);
/** Whether Back will stop at an entry that open() makes now. inFrame: when a module's page was used last, as it says. */
export const canOpen = (inFrame = 0) =>
  !backAt || Math.max(usedAt, inFrame) > backAt || !!spare() || (Date.now() - backAt > LASTS && (navigator.userActivation?.isActive ?? true));

/** Replaces the address of the page while an overlay may be open over it (replace: asks the router to). */
export function renamePage(replace) {
  const id = history.state?.__overlay;
  replace();
  if (id) history.replaceState({ ...history.state, __overlay: id }, '');
}

/** What an entry was for was closed in another way than with Back. */
export function closedElsewhere(entry) {
  const i = stack.indexOf(entry);
  if (i < 0) return;
  stack.splice(i, 1);
  dead.set(entry.id, entry.href);
}

// Registered before the router mounts, so it runs first and can stop the router seeing the pop.
window.addEventListener('popstate', (e) => {
  const prev = last;
  last = history.state;
  backAt = Date.now();
  const curId = history.state?.__overlay;
  lookAt(curId);
  cameTo(entryNow());
  // Overlays opened after this entry close. Those before it stay: the search of the list, while going back from one of
  // the notes opened from it to another.
  const before = overlaysUnder();
  const closing = stack.splice(stack.findLastIndex((s) => before.has(s.id)) + 1).reverse();
  for (const s of closing) {
    s.viaBack = true;
    s.close();
  }
  if (closing.length && history.state?.idx === page.state?.idx) {
    e.stopImmediatePropagation();
    // The page was given another address while the overlay was open: this entry still has the one before.
    if (location.href !== page.href) history.replaceState({ ...page.state, __overlay: curId }, '', page.href);
    return;
  }
  // Leaving a dead overlay entry backwards to the same page: skip it with one more step back.
  if (prev?.__overlay && dead.get(prev.__overlay) === location.href && prev.__overlay !== curId) {
    const d = prev.__overlay;
    const prevIdx = prev.idx;
    if (prevIdx === history.state?.idx) {
      e.stopImmediatePropagation();
      dead.delete(d);
      history.back();
      return;
    }
  }
  leave();
  page = { state: history.state, href: location.href };
});

// Hook for overlays that aren't MUI modals (selection mode, search).
export function useBackToClose(isOpen, onClose) {
  const ref = useLatest(onClose);
  useEffect(() => {
    if (!isOpen) return;
    const entry = open(() => ref.current?.());
    return () => {
      if (!entry.viaBack) closedElsewhere(entry);
    };
  }, [isOpen, ref]);
}

// Every MUI Modal (Dialog, Drawer, Menu, Popover, Select) is a direct child of <body> while open.
const modals = new Map(); // element -> entry
const waiting = new Set();
const CLOSED = 500; // ms: by then a window that closes is gone

/** Whether a dialog, menu, drawer or sheet is open. */
export const modalOpen = () => modals.size > 0;

/** Calls fn once none is open (now, if none is); returns a function that calls it off. */
export function afterModals(fn) {
  if (!modalOpen()) return fn(), () => {};
  waiting.add(fn);
  return () => waiting.delete(fn);
}

function watchModals() {
  const isOpen = (el) => el.isConnected && el.classList.contains('MuiModal-root') && !el.classList.contains('MuiModal-hidden');
  const classWatch = new MutationObserver(() => sync());
  const watch = (el) => {
    const entry = open(() => {
      // MUI closes the topmost modal on Escape, through its own onClose.
      const target = el.contains(document.activeElement) ? document.activeElement : el.firstElementChild || el;
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      // The field that has the focus may have taken the key for itself (a label that is being renamed). The window is
      // still there then, and the next Back is for it again, not for the page behind it.
      setTimeout(() => modals.get(el) === entry && isOpen(el) && [...modals.keys()].pop() === el && watch(el), CLOSED);
    });
    modals.set(el, entry);
  };
  const sync = () => {
    for (const el of document.body.children) {
      if (!modals.has(el) && isOpen(el)) {
        watch(el);
        // It is in front, so screen readers must get to it. MUI leaves it hidden from them when a menu or sheet that was
        // closing is gone in the same moment.
        el.removeAttribute('aria-hidden');
        classWatch.observe(el, { attributes: true, attributeFilter: ['class'] });
      }
    }
    for (const [el, entry] of modals) {
      if (!isOpen(el)) {
        modals.delete(el);
        if (!entry.viaBack) closedElsewhere(entry);
      }
    }
    if (modalOpen()) return;
    const now = [...waiting];
    waiting.clear();
    now.forEach((fn) => fn());
  };
  new MutationObserver(sync).observe(document.body, { childList: true });
  sync();
}

if (document.body) watchModals();
else document.addEventListener('DOMContentLoaded', watchModals);
