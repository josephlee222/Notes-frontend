// The project that is open: what every part of the maker works with.
//
//   const { project, change, view, setView } = useProject();
//   change((p) => setProps(p, view.part, { text }), { merge: `text ${view.part}` });
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { snack, t, trouble } from 'notes-kit/react';
import { placeOfScreen } from '../model/project.js';
import { arrive } from '../ui/arrive.js';
import { makeEditor } from './history.js';
import { makeSaver, openProject } from './saver.js';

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
  const opened = useRef(null);
  useEffect(() => {
    if (opened.current === key) return undefined; // (effects run again when a page that was over this one is gone)
    let here = true;
    openProject(key).then(
      (found) => here && ((opened.current = key), setState({ value: { key, ...found } })),
      (error) => here && setState({ error }),
    );
    return () => (here = false);
  }, [key, turn]);
  return { ...state, retry: () => (setState({ loading: true }), setTurn((n) => n + 1)) };
}

/** What there is to tell about saving (saver.js). */
function say(what, error) {
  if (what === 'failed') snack(trouble(error, t("This isn't saved yet. It is tried again by itself.")));
  else if (what === 'other') snack(t('Also changed on another device. See “Earlier versions”.'));
  else if (what === 'back') snack(t('Deleted on another device, and restored here.'));
  else snack(t('Updated from another device.'));
}

const firstView = (project) => ({ tab: 'layout', screen: Object.values(project.places)[0].screens[0], part: null });

export function ProjectProvider({ value: { key, project: first, stamp, isKept }, children }) {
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

  const [saver] = useState(() => makeSaver({ key, editor, stamp, isKept, onState: setSaving, say }));
  useEffect(() => saver.start(), [saver]);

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
          arrive(); // (it may have been opened from the app bar: nothing here has the focus then)
        };
        set((all) => [...all, { id, Component, props, open: true, close }]);
      }),
    [],
  );
  return [dialogs, show];
}
