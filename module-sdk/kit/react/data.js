// The person's notes and what the module keeps, as hooks. Each gives an object with what it is about, and
//   loading   until it is there (also while it is fetched once more after an error)
//   error     why it couldn't be had, or null
//   reload()  fetch it again
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { block, context, labels, notes, onContext, storage } from '../../notes-sdk.js';
import { changesTo } from '../changes.js';
import { onNewDay, today } from '../dates.js';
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

/** In how many ms to try again after this error, for the so-manyth time; null when that wouldn't help. */
const retryIn = ({ code } = {}, tries) => (code === 'rate_limited' ? 60_000 : /^(network|timeout|http_5\d\d)$/.test(code) ? Math.min(3_000 * 2 ** tries, 60_000) : null);
/**
 * Anything that is fetched: const list = useLoad(() => notes.list({ query }), [query]); list.data. It is fetched again when something in `deps` changes, and
 * an answer that comes too late for that is left out. What is there stays until the new one comes. Without a connection it is tried again and again.
 * (also: what it is fetched again for, too, when it stays about the same.)
 */
export function useLoad(load, deps = [], also = []) {
  const [state, setState] = useState({ data: undefined, loading: true, error: null });
  const latest = useLatest(load);
  const [it] = useState(() => {
    let turn = 0;
    let about = null; // the deps now
    let had = null; // those of what is there
    let timer = 0;
    let tries = 0;
    return {
      async reload() {
        const mine = ++turn;
        clearTimeout(timer);
        try {
          const data = await latest.current();
          if (mine !== turn) return;
          had = about;
          tries = 0;
          setState({ data, loading: false, error: null });
        } catch (error) {
          if (mine !== turn) return;
          // (What is there stays then, too, but not for something else: those are the notes of another label, say.)
          const stays = had === about;
          const wait = retryIn(error, tries++);
          if (wait) timer = setTimeout(it.reload, wait);
          setState(({ data }) => ({ data: stays ? data : undefined, error, loading: !stays || data === undefined }));
        }
      },
      start(next) {
        if (!about || next.some((d, i) => !Object.is(d, about[i]))) {
          about = next;
          tries = 0;
          setState((s) => (s.error ? { ...s, error: null } : s)); // (that was about the one before)
        }
        it.reload();
      },
      stop() {
        turn++;
        clearTimeout(timer);
      },
    };
  });
  useEffect(() => {
    it.start(deps);
    return it.stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- (the caller says what it depends on)
  }, [it, ...deps, ...also]);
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

const NONE = []; // (always the same one: an effect that depends on the list would run without an end)
/** The notes that a query finds (notes.list in the SDK), kept up to date: const { notes, total } = useNotes({ label: 'Recipes' }). Needs notes.read, and "events" to
 *  follow changes at once. */
export function useNotes(query = {}) {
  const { data, ...rest } = useLoad(() => notes.list(query), [JSON.stringify(query)]);
  useNoteChanges(rest.reload);
  return { notes: data?.notes ?? NONE, total: data?.total ?? 0, ...rest };
}

/**
 * One note with its text, kept up to date: the one beside a panel or a menu action, or the one with this id. Gives { note, change }; change((note) => fields)
 * saves something of it (notes.change in the SDK), and gives the note, or null when that failed and the person was told.
 */
export function useNote(id) {
  const here = useContextNow().note;
  const which = id ?? here?.id;
  const { data, ...rest } = useLoad(async () => (which ? notes.get(which) : null), [which], [id ? null : here?.updated_at]);
  const latest = useLatest(data);
  const [mine, setMine] = useState(null); // { note, over }: as it was saved from here, and what was there then
  useNoteChanges((changes) => (!changes.length || changes.some((c) => c.id === which)) && rest.reload());
  const read = data?.id === which ? data : null;
  // (Someone else's note keeps its time when its labels or its colour change.)
  const note = mine && mine.note.id === which && (mine.note.updated_at > (read?.updated_at ?? '') || mine.over === read) ? mine.note : read;
  const newest = useLatest(note);
  const last = useRef(null);
  // (One after the other, each on what the one before made of it: the server can't tell that someone else's note changed.)
  const change = (edit) =>
    (last.current = Promise.resolve(last.current).then(async () => {
      try {
        const now = await notes.change(newest.current?.id === note?.id ? newest.current : note, edit);
        newest.current = now;
        setMine({ note: now, over: latest.current });
        return now;
      } catch (e) {
        snack(trouble(e, t("Couldn't save that. Try again.")));
        return null;
      }
    }));
  return { note, change, ...rest, loading: !!which && !note };
}

/** The day it is, as '2026-12-30', drawn again when it has become another one. endsAt: as in today(). */
export function useToday({ endsAt = 0 } = {}) {
  const [, draw] = useState(0);
  useEffect(() => onNewDay(() => draw((n) => n + 1), { endsAt }), [endsAt]);
  return today({ endsAt }); // (looked up each time: endsAt may be a setting that was read only now)
}

/** The person's labels, [{ name, count }]. Needs labels.read. */
export function useLabels() {
  const { data, ...rest } = useLoad(() => labels.list());
  useNoteChanges(rest.reload);
  return { labels: data ?? NONE, ...rest };
}

const values = new Map();
function valueOf(key, fallback, options) {
  if (!values.has(key)) {
    const it = kept(key, fallback, { store: storage, ...options });
    values.set(key, it);
    // (Once, as it is tried again and again. Not when it only couldn't be read: then nothing is missing.)
    let told = false;
    it.onChange(() => {
      const unsaved = !!it.error && it.saving;
      if (unsaved && !told) snack(trouble(it.error, t("This isn't saved yet. It is tried again by itself.")));
      told = unsaved;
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
  const { language: of, editable = false } = useContextNow();
  const [all] = useState(blockChanges);
  const [, draw] = useState(0);
  useEffect(() => {
    const again = () => draw((n) => n + 1);
    drawn.add(again);
    const stop = onContext(() => all.heard()); // (also a text that is drawn already: someone else may have made the same change)
    return () => {
      drawn.delete(again);
      stop();
    };
  }, [all]);
  const change = (edit) => {
    all.make({ edit });
    redraw();
  };
  return { code: all.text(), language: of, editable, change };
}
