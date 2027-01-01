// What is being worked on, and the way back: every change gives a new project (model/project.js), and the ones before it are kept. Changes that belong together (a word
// as it is typed, a block as it is moved) are one step.
const MOST = 200;
const TOGETHER = 1200; // ms

/**
 * makeEditor(project) gives
 *   project, canUndo, canRedo, version (one more after each change)
 *   change(next, { at, merge })   next: a project, or (project) => project; the same one is no change. at: where it happened, a view such as { tab: 'layout', screen, part }: undo goes
 *                                 there. merge: a word; changes one after the other with the same word are one step
 *   undo(), redo()                give the view where it happened, or nothing
 *   reset(project)                another one, without a way back
 *   onChange(fn)
 */
export function makeEditor(first) {
  const listeners = new Set();
  let back = [];
  let forth = [];
  let last = { merge: null, at: 0 };
  const it = {
    project: first,
    version: 0,
    canUndo: false,
    canRedo: false,
    state: null,
    change(next, { at = null, merge = null } = {}) {
      const project = typeof next === 'function' ? next(it.project) : next;
      if (!project || project === it.project) return;
      const now = Date.now();
      const together = merge && merge === last.merge && now - last.at < TOGETHER && back.length && !forth.length;
      if (!together) back = [...back.slice(1 - MOST), { project: it.project, at }];
      forth = [];
      last = { merge, at: now };
      put(project);
    },
    undo: () => step(back, forth, (a, b) => ((back = a), (forth = b))),
    redo: () => step(forth, back, (a, b) => ((forth = a), (back = b))),
    reset(project) {
      back = [];
      forth = [];
      put(project);
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  function step(from, to, keep) {
    const entry = from.at(-1);
    if (!entry) return null;
    keep(from.slice(0, -1), [...to, { project: it.project, at: entry.at }]);
    last = { merge: null, at: 0 };
    put(entry.project);
    return entry.at || {};
  }
  function put(project) {
    it.project = project;
    it.version++;
    it.canUndo = !!back.length;
    it.canRedo = !!forth.length;
    it.state = { project, version: it.version, canUndo: it.canUndo, canRedo: it.canRedo };
    listeners.forEach((fn) => fn(it));
  }
  it.state = { project: first, version: 0, canUndo: false, canRedo: false };
  return it;
}
