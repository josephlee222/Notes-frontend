// The list of what to look at, kept right while someone works: it is gone through a moment after the last change, when the page has nothing else to do. All that show it
// share one.
import { useSyncExternalStore } from 'react';
import { codeProblems, problemsOf, sortProblems } from '../model/problems.js';
import { useProject } from '../state/useProject.jsx';

const PAUSE = 400; // ms after the last change
const PATIENCE = 1500; // ms that a busy page may keep it waiting
const idle = (fn) => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: PATIENCE }) : setTimeout(fn, 50));

const stores = new WeakMap(); // editor -> its list
function storeOf(editor) {
  if (!stores.has(editor)) stores.set(editor, makeStore(editor));
  return stores.get(editor);
}
const same = (a, b) => a.length === b.length && a.every((p, i) => p.id === b[i].id && p.text === b[i].text && p.where === b[i].where && p.level === b[i].level);

function makeStore(editor) {
  const listeners = new Set();
  let list = [];
  let inCode = []; // (what was found in the code last: it stays until there is something newer, so that nothing flickers)
  let done = null; // the project that this is about
  let timer = 0;
  let stop = null;
  const put = (next) => {
    // (The same list for the same things: who shows it doesn't draw again. Their fixes work on any project.)
    if (same(list, next)) return;
    list = next;
    listeners.forEach((fn) => fn());
  };
  async function look() {
    const { project } = editor;
    if (done === project) return;
    done = project;
    let found = [];
    try {
      found = problemsOf(project);
      put(sortProblems([...found, ...inCode]));
      const more = await codeProblems(project);
      if (done !== project) return;
      inCode = more;
      put(sortProblems([...found, ...inCode]));
    } catch (e) {
      // (A project that can't be gone through is no reason to stop working on it.)
      console.error(e);
    }
  }
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => idle(() => listeners.size && look()), PAUSE);
  };
  return {
    get: () => list,
    /** As it is now, without waiting: for who is about to pack. */
    async now() {
      clearTimeout(timer);
      done = null;
      await look();
      return list;
    },
    on(fn) {
      listeners.add(fn);
      if (!stop) {
        stop = editor.onChange(later);
        later();
      }
      return () => {
        listeners.delete(fn);
        if (listeners.size) return;
        stop?.();
        stop = null;
        clearTimeout(timer);
      };
    },
  };
}

/** [{ id, level, text, where, icon, at, fix? }] of model/problems.js, the worst first. */
export function useProblems() {
  const store = storeOf(useProject().editor);
  return useSyncExternalStore(store.on, store.get);
}
/** The same right now: const list = await problemsNow(open). */
export const problemsNow = ({ editor }) => storeOf(editor).now();
