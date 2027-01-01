// The project that is open: what every part of the maker works with.
//
//   const { project, change, view, setView } = useProject();
//   change((p) => setProps(p, view.part, { text }), { merge: `text ${view.part}` });
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { snack, t, trouble } from 'notes-kit/react';
import { placeOfScreen } from '../model/project.js';
import { makeEditor } from './history.js';
import { keepVersion, readProject, writeProject } from './store.js';

const SAVE_AFTER = 1200;
const RETRY = 10_000;
const Open = createContext(null);
/**
 * What is open:
 *   key             what it is kept under
 *   project         see model/project.js. Never change it in place
 *   change(next, { merge, at })   next: a project or (project) => project; see state/history.js. `at` is the view of now when it isn't given
 *   undo(), redo(), canUndo, canRedo
 *   view            what shows: { tab: 'layout' | 'logic' | 'words' | 'details', screen, part, mode?, … }. Tabs may keep things of their own in it
 *   setView(fields)  some of them change; null for what isn't there any more
 *   saving          'saved', 'saving' or 'failed'
 *   editor          the same without React: editor.project is always the newest one, editor.onChange(fn)
 *   flush()         save now
 *   replace(project)   another one takes its place, as one step that can be undone
 *   show(Component, props)   show() of the kit, for a dialog that works with the project: useProject() is there in it, too
 */
export const useProject = () => useContext(Open);

/** Reads it: { loading, error, retry, value }, where value is what <ProjectProvider> needs. */
export function useOpening(key) {
  const [state, setState] = useState({ loading: true });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let here = true;
    readProject(key).then(
      (found) => here && setState({ value: { key, ...found } }),
      (error) => here && setState({ error }),
    );
    return () => (here = false);
  }, [key, turn]);
  return { ...state, retry: () => (setState({ loading: true }), setTurn((n) => n + 1)) };
}

const firstView = (project) => ({ tab: 'layout', screen: Object.values(project.places)[0].screens[0], part: null });

export function ProjectProvider({ value: { key, project: first, stamp: firstStamp }, children }) {
  const [editor] = useState(() => makeEditor(first));
  const state = useSyncExternalStore(editor.onChange, () => editor.state);
  const [view, putView] = useState(() => firstView(first));
  const viewNow = useRef(view);
  const setView = useCallback((fields) => {
    viewNow.current = { ...viewNow.current, ...fields };
    putView(viewNow.current);
  }, []);
  const [saving, setSaving] = useState('saved');
  const [dialogs, show] = useDialogs();

  const saver = useMemo(() => {
    let stamp = firstStamp;
    let written = first;
    let timer = 0;
    let busy = null;
    const later = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(flush, ms);
    };
    async function write() {
      const mine = editor.project;
      try {
        stamp = await writeProject(key, mine, stamp);
        written = mine;
        setSaving(editor.project === mine ? 'saved' : 'saving');
      } catch (e) {
        if (e.code !== 'conflict' || !e.project) {
          setSaving('failed');
          snack(trouble(e, t("This isn't saved yet. It is tried again by itself.")));
          return later(RETRY);
        }
        // Another device wrote meanwhile. What is here goes on; the other one is kept among the versions, so neither is lost.
        stamp = e.stamp;
        await keepVersion(key, e.project, { packed: false, name: `other ${new Date().toISOString().slice(0, 16)}` }).catch(() => {});
        snack(t('This module was changed on another device, too. That one is under “Earlier versions”.'));
        return later(0);
      }
      if (editor.project !== written) later(SAVE_AFTER);
      return undefined;
    }
    function flush() {
      clearTimeout(timer);
      if (editor.project === written) return busy || Promise.resolve();
      return (busy ||= write().finally(() => (busy = null)));
    }
    return { flush, later };
  }, [editor, key, first, firstStamp]);

  useEffect(() => {
    const stop = editor.onChange(() => {
      setSaving('saving');
      saver.later(SAVE_AFTER);
    });
    const leave = () => void saver.flush();
    const hide = () => document.visibilityState === 'hidden' && leave();
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      stop();
      leave();
      removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [editor, saver]);

  const value = useMemo(() => {
    const change = (next, { at, merge } = {}) => editor.change(next, { merge, at: at || viewNow.current });
    // (A step may have brought back a screen or a part, or taken one away.)
    const go = (at) => {
      if (!at) return;
      const { screens } = editor.project;
      const wanted = { ...viewNow.current, ...at };
      setView({ ...at, screen: screens[wanted.screen] ? wanted.screen : firstView(editor.project).screen });
    };
    return { key, editor, change, undo: () => go(editor.undo()), redo: () => go(editor.redo()), replace: (project) => change(project), setView, show, flush: saver.flush };
  }, [editor, key, saver, setView, show]);

  // What shows has to be there.
  const { project } = state;
  const screen = project.screens[view.screen] ? view.screen : firstView(project).screen;
  const all = { ...value, ...state, saving, view: { ...view, screen, place: placeOfScreen(project, screen) } };
  return (
    <Open value={all}>
      {children}
      {dialogs.map(({ id, Component, props, open, close }) => (
        <Component key={id} {...props} open={open} close={close} />
      ))}
    </Open>
  );
}

const GONE = 400; // ms after which a dialog that was closed has faded away
let count = 0;
function useDialogs() {
  const [dialogs, set] = useState([]);
  const show = useCallback(
    (Component, props) =>
      new Promise((resolve) => {
        const id = ++count;
        const close = (value = null) => {
          set((all) => all.map((d) => (d.id === id ? { ...d, open: false } : d)));
          setTimeout(() => set((all) => all.filter((d) => d.id !== id)), GONE);
          resolve(value);
        };
        set((all) => [...all, { id, Component, props, open: true, close }]);
      }),
    [],
  );
  return [dialogs, show];
}
