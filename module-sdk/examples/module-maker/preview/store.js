// What is set for trying a module, and what it keeps meanwhile: one for each project, for as long as the maker is open. The small preview beside the editor and the full one
// both work with it, so what was done in the one is there in the other.
import { useSyncExternalStore } from 'react';
import { addDays } from 'notes-kit';
import { t } from 'notes-kit/react';
import { freshNotes, madeUpServer } from '../../../preview/made-up.js';
import { DAY, KEY } from '../made/keys.js';
import { canReadNotes } from '../model/from.js';
import { startOfBlock } from '../model/generate.js';
import { makeLive } from './live.js';
import { makeLog } from './log.js';
import { madeUpNotes } from './madeUpNotes.js';

const stores = new Map();
const FIRST = {
  place: null, //     'page', 'block', 'panel' or 'action'; null: the one that is worked on
  dark: null, //      null: as the app
  language: null, //  null: the one of the app when the module has it, else its own
  notes: 'many', //   'none', or 'mine': the person's own ones, which are only read
  mine: null, //      how it stands with those: 'getting', 'here', 'empty' (there are none), 'failed' or 'ended' (the app doesn't let the maker read them any more)
  wrote: 0, //        how often something was changed that isn't changed in those
  clean: false, //    each start with nothing kept
  calls: true, //     what it asks of the app is in the messages
  reading: false, //  the note with the block can only be read
  code: null, //      the text of the block; null: as a new one
  note: null, //      the id of the note that the panel or the menu belongs to
  shown: true, //     the box under it is open
  tab: 'messages', // or 'data' or 'steps': what shows in that
  steps: false, //    each step says that it runs, and lights up
  size: 'phone', //   or 'computer', of the full one
  closed: false, //   the panel was closed
  day: false, //      it keeps something that goes by the day
};

/**
 * { state, set(fields), onChange, server, log, live, trace, see(yes), seeing(), kept, useMine(sdk, project), leaveMine(project), ready(one), again(), startAfresh(),
 *   noteNow(), openNote(id), write(id, fields), look(id), follow(project) }
 */
export function previewOf(key) {
  if (!stores.has(key)) stores.set(key, makePreview());
  return stores.get(key);
}

/** One that nobody else has: what is tried with it is gone with whoever made it. */
export function makePreview() {
  const listeners = new Set();
  // (The menu of the full preview is there already when the first day is kept: it has to hear of it.)
  const made = madeUpServer({ notes: freshNotes(madeUpNotes()), keep: () => it.hasDay() !== it.state.day && it.set({ day: it.hasDay() }) });
  let real = null; // the person's own notes, see realNotes.js: while they are wanted
  let told = false; // that what is changed in those is only changed here: once for each start
  let fields = null; // what the data starts with, as it was at the last run
  let template = null;
  let beside = null;
  let seeing = null;
  const it = {
    state: FIRST,
    /** What answers the module just now. */
    get server() {
      return real || made;
    },
    log: makeLog(),
    live: makeLive(),
    trace: null, // what ran, see trace.js: once somebody wanted to see it
    /** What it takes to see it run: { marks }. Only fetched when it is wanted. */
    seeing: () =>
      (seeing ||= Promise.all([import('../code/marks.js'), import('./trace.js')]).then(([{ marks }, { makeTrace }]) => {
        it.trace = makeTrace();
        it.set({});
        return { marks };
      })),
    /** See it run, or not any more. Fails when that can't be fetched, and then it is off again. */
    async see(yes) {
      if (!yes) it.trace?.clear();
      it.set({ steps: yes });
      if (!yes) return;
      try {
        await it.seeing();
      } catch (error) {
        seeing = null;
        it.set({ steps: false });
        throw error;
      }
    },
    kept: {}, // place -> where it was: the screens, what was typed in its search…
    set(what) {
      const notes = what.notes && what.notes !== it.state.notes ? what.notes : null;
      it.state = { ...it.state, ...what };
      if (notes && notes !== 'mine') {
        real = null;
        made.data.notes = notes === 'none' ? [] : freshNotes(madeUpNotes());
      }
      listeners.forEach((fn) => fn());
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** From now on with the person's own notes. sdk: { notes, labels }. project: one that may read them, see model/from.js. */
    async useMine(sdk, project) {
      if (canReadNotes(project) !== 'yes') throw new Error("This project can't have your notes");
      const { realNotes } = await import('./realNotes.js');
      const mine = realNotes({ sdk, made });
      mine.onWrite(({ left }) => {
        if (real !== mine) return;
        // (Under the line with what the module did, which comes when it has its answer.)
        const say = (text) => setTimeout(() => it.log.add({ level: 'note', text }));
        if (left) say(t('Only the first 200 notes have the new label here.'));
        if (!told) say(t('Only here, not in your notes.'));
        told = true;
        it.set({ wrote: it.state.wrote + 1 });
      });
      mine.onEnd(() => real === mine && it.set({ mine: 'ended' }));
      real = mine;
      beside = null;
      it.set({ notes: 'mine', mine: 'getting', note: null });
    },
    /** Before a run: whether this project may not have the person's own notes any more, as a part that came in meanwhile may have brought code of somebody else's along. */
    leaveMine(project) {
      if (!real || canReadNotes(project) === 'yes') return false;
      it.set({ notes: 'many', note: null });
      it.log.add({ level: 'note', text: t('Made-up notes again: there is code from somebody else in it now.') });
      return true;
    },
    /** And then: the person's own notes are there, when it is to have those. one: it needs one beside it. */
    async ready(one) {
      if (!real) return;
      const mine = real;
      try {
        const was = mine.beside;
        const { empty } = await mine.begin(one);
        const now = empty ? 'empty' : 'here';
        if (real === mine && (it.state.mine !== now || mine.beside !== was)) it.set({ mine: now });
      } catch (error) {
        if (real !== mine) return;
        if (it.state.mine !== 'ended') it.set({ mine: 'failed' });
        throw Object.assign(error, { ownNotes: true });
      }
    },
    /** It starts again because somebody wants that: one's own notes are read anew. */
    again() {
      if (!real) return;
      real.startAfresh();
      it.set({ mine: 'getting' });
    },
    /** With nothing kept, as the first time. */
    startAfresh() {
      it.again();
      made.startAfresh(it.state.notes === 'none' ? [] : freshNotes(madeUpNotes()));
      it.kept = {};
      beside = null;
      it.set({ code: null, note: null });
    },
    /** Whether it keeps something that goes by the day: only then there is a next day to try. */
    hasDay: () => !!made.data.storage[KEY]?.value?.[DAY],
    /** As if what is kept were from yesterday: at the next start a new day begins. */
    endDay() {
      const data = made.data.storage[KEY]?.value;
      if (data?.[DAY]) data[DAY] = addDays(data[DAY], -1);
    },
    /** The note that is open behind a panel or a menu. There is always one, but for the moment that it takes to get one of the person's own. */
    noteNow() {
      if (real) return real.beside;
      const all = made.data.notes;
      const find = () => [it.state.note, beside].map((id) => all.find((n) => n.id === id)).find(Boolean) || all.find((n) => !n.locked && !n.archived && n.permission !== 'view');
      if (!find()) all.push(...freshNotes([{ id: 'own' }]));
      const note = find();
      beside = note.id; // (the same one goes on, also when its title is taken out)
      return note;
    },
    /** Another note is the open one. */
    async openNote(id) {
      await real?.take(id);
      it.set({ note: id });
    },
    /** It is changed by hand. (It may be gone by now: what is typed comes a moment later.) */
    write(id, what) {
      if (it.server.data.notes.some((n) => n.id === id)) it.server.change(id, what);
    },
    /** A promise of a note, for its title; nothing when there is none with this id. */
    look: async (id) => (real ? real.look(id) : made.data.notes.find((n) => n.id === id)),
    /** Before a run: what starts with something else now starts with that, though it was changed here meanwhile. Who changes the first number wants to see it. */
    follow(project) {
      const now = Object.fromEntries(Object.entries(project.data).map(([name, f]) => [name, JSON.stringify([f.kind, f.start, f.keep])]));
      told = false;
      const data = made.data.storage[KEY]?.value;
      // (A name that starts with a $ is one of its own.)
      if (fields && data) for (const name of Object.keys(data)) if (!name.startsWith('$') && fields[name] !== now[name]) delete data[name];
      fields = now;
      const text = project.places.block ? startOfBlock(project) : null;
      if (template !== null && text !== template && it.state.code !== null) it.set({ code: null });
      template = text;
    },
  };
  return it;
}

export const usePreviewState = (store) => useSyncExternalStore(store.onChange, () => store.state);
export const useLog = (log) => useSyncExternalStore(log.onChange, () => log.rows);
/** What tells what runs in the project that is open, or null as long as nobody wanted to see it. */
export function useTrace(key) {
  const store = previewOf(key);
  return useSyncExternalStore(store.onChange, () => store.trace);
}
const nothing = [];
const never = () => () => {};
/** The events of the trace, see trace.js. */
export const useEvents = ({ trace }) => useSyncExternalStore(trace?.onChange ?? never, () => trace?.state.events ?? nothing);
