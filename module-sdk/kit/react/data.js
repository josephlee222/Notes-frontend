// The person's notes and what the module keeps, as hooks. Each gives an object with what it is about, and
//   loading   until it is there (also while it is fetched once more after an error)
//   error     why it couldn't be had, or null
//   reload()  fetch it again
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { block, context, labels, notes, onContext, storage } from '../../notes-sdk.js';
import { changesTo } from '../changes.js';
import { kept } from '../kept.js';
import { t, trouble } from '../texts.js';
import { snack } from './feedback.js';

/** What connect() gave (start.js). */
export const Hello = createContext(null);
const useContextNow = () => useSyncExternalStore(onContext, context);
/** What the app told when the page opened (connect() in the SDK), and `context`, which is always what it is now:
 *  { slot, context, granted, features, language, module }. */
export const useModule = () => ({ ...useContext(Hello), context: useContextNow() });

const useLatest = (value) => {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
};

/**
 * Anything that is fetched: const list = useLoad(() => notes.list({ query }), [query]); list.data. It is fetched again when something in `deps` changes, and
 * an answer that comes too late for that is left out. What is there stays until the new one comes.
 */
export function useLoad(load, deps = []) {
  const [state, setState] = useState({ data: undefined, loading: true, error: null });
  const latest = useLatest(load);
  const [it] = useState(() => {
    let turn = 0;
    return {
      async reload() {
        const mine = ++turn;
        try {
          const data = await latest.current();
          if (mine === turn) setState({ data, loading: false, error: null });
        } catch (error) {
          if (mine === turn) setState((s) => ({ ...s, error, loading: s.data === undefined }));
        }
      },
      stop: () => void turn++,
    };
  });
  useEffect(() => {
    it.reload();
    return it.stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- (the caller says what it depends on)
  }, [it, ...deps]);
  return { ...state, reload: it.reload };
}

const SOON = 300; // ms: several changes at once are fetched once
/** Run fn when notes changed (that takes the "events" permission), and when the person comes back to the page. */
function useNoteChanges(fn) {
  const latest = useLatest(fn);
  useEffect(() => {
    let timer = 0;
    let all = [];
    const soon = (changes) => {
      all = [...all, ...changes];
      timer ||= setTimeout(() => {
        const heard = all;
        timer = 0;
        all = [];
        latest.current(heard);
      }, SOON);
    };
    const back = () => document.visibilityState === 'visible' && soon([]);
    const stop = notes.onChange(soon);
    document.addEventListener('visibilitychange', back);
    return () => {
      stop();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [latest]);
}

/** The notes that a query finds (notes.list in the SDK), kept up to date: const { notes, total } = useNotes({ label: 'Recipes' }). Needs notes.read, and "events" to
 *  follow changes at once. */
export function useNotes(query = {}) {
  const { data, ...rest } = useLoad(() => notes.list(query), [JSON.stringify(query)]);
  useNoteChanges(rest.reload);
  return { notes: data?.notes ?? [], total: data?.total ?? 0, ...rest };
}

/**
 * One note with its text, kept up to date: the one beside a panel or a menu action, or the one with this id. Gives { note, change }; change((note) => fields)
 * saves something of it (notes.change in the SDK), and gives the note, or null when that failed and the person was told.
 */
export function useNote(id) {
  const here = useContextNow().note;
  const which = id ?? here?.id;
  const { data, ...rest } = useLoad(async () => (which ? notes.get(which) : null), [which, id ? null : here?.updated_at]);
  const [mine, setMine] = useState(null); // as it was saved from here
  useNoteChanges((changes) => (!changes.length || changes.some((c) => c.id === which)) && rest.reload());
  const note = mine?.id === which && mine.updated_at > (data?.updated_at ?? '') ? mine : data?.id === which ? data : null;
  const change = async (edit) => {
    try {
      const now = await notes.change(note, edit);
      setMine(now);
      return now;
    } catch (e) {
      snack(trouble(e, t("Couldn't save that. Try again.")));
      return null;
    }
  };
  return { note, change, ...rest, loading: rest.loading || (!!which && !note && !rest.error) };
}

/** The person's labels, [{ name, count }]. Needs labels.read. */
export function useLabels() {
  const { data, ...rest } = useLoad(() => labels.list());
  useNoteChanges(rest.reload);
  return { labels: data ?? [], ...rest };
}

const values = new Map();
function valueOf(key, fallback, options) {
  if (!values.has(key)) {
    const it = kept(key, fallback, { store: storage, ...options });
    values.set(key, it);
    // (Once, as it is tried again and again.)
    let told = false;
    it.onChange(() => {
      if (it.error && it.ready && !told) snack(trouble(it.error, t("This isn't saved yet. It is tried again by itself.")));
      told = !!it.error;
    });
  }
  return values.get(key);
}
/**
 * A value that is kept for the person, the same on all their devices: const settings = useStored('settings', { sound: true }); settings.value.sound;
 * settings.set((now) => ({ ...now, sound: false })). It shows at once, and is saved a moment later; when that fails the person is told, and it is tried again. Every component that
 * asks for the same key has the same value. options: as in kept(). Needs the storage permission.
 */
export function useStored(key, fallback = null, options) {
  const it = valueOf(key, fallback, options);
  const { value, ready, error, saving } = useSyncExternalStore(it.onChange, () => it.state);
  useEffect(() => {
    if (!it.ready) it.load().catch(() => {});
  }, [it]);
  return { value, set: it.set, loading: !ready, error, saving, reload: () => it.load().catch(() => {}) };
}

const drawn = new Set();
const redraw = () => drawn.forEach((fn) => fn());
let changes = null;
const blockChanges = () =>
  (changes ||= changesTo({
    read: () => context().code ?? '',
    write: block.update,
    saved: redraw,
    lost: (change, error) => {
      redraw();
      snack(trouble(error, t("Couldn't save that. Try again.")));
    },
  }));
/**
 * The code block that this frame draws: { code, language, editable, change }. change((code) => newCode) gives it a new text; it shows at once, and is made again on the newer text
 * when someone else changed that at the same moment (give null when it can't be made any more).
 */
export function useBlock() {
  const { code = '', language: of, editable = false } = useContextNow();
  const [all] = useState(blockChanges);
  const [, draw] = useState(0);
  useEffect(() => {
    const again = () => draw((n) => n + 1);
    drawn.add(again);
    return () => drawn.delete(again);
  }, []);
  useEffect(() => all.heard(), [all, code]);
  const change = (edit) => {
    all.make({ edit });
    redraw();
  };
  return { code: all.text(), language: of, editable, change };
}
