// Tells the server what became of a label, so that the public notebooks and AI apps that name it go along: a renamed
// label is changed note by note here, which says nothing about them. What is to be sent waits in a list on this device
// until the notes with the label are up there, offline too, and goes in the order it was done.
import { Api } from './api';
import { getDirtyNotes } from './db';
import { MOVES, serverTold } from './labels';
import { changedSettings } from './noteFields';
import { accountChanged } from './session';
import { refusedNote, scheduleSync } from './sync';

/** [{ id, at, body }]: what the server wasn't told yet. */
export function waiting() {
  try {
    return JSON.parse(localStorage.getItem(MOVES)) || [];
  } catch {
    return [];
  }
}
const keep = (list) => (list.length ? localStorage.setItem(MOVES, JSON.stringify(list)) : localStorage.removeItem(MOVES));

const mine = new Map(); // id of what this window did -> null, or what takes it back once it was sent
/** bodies: see POST /api/labels/moved. Returns a function that takes it back, sent or not. */
export function tellMoved(bodies) {
  const told = bodies.map((body) => ({ id: crypto.randomUUID(), at: Date.now(), body }));
  told.forEach(({ id }) => mine.set(id, null));
  if (told.length) keep([...waiting(), ...told]);
  scheduleSync();
  return async () => {
    await running;
    const ids = told.map(({ id }) => id);
    keep(waiting().filter(({ id }) => !ids.includes(id)));
    tellMoved(ids.map((id) => mine.get(id)).filter(Boolean).reverse().map((undo) => ({ undo })));
  };
}

// The labels of a note that aren't on the server yet. (One it refuses doesn't hold up the others.)
const relabelled = (n) => !n.sync_error && !n.purge && !!n.base_settings && changedSettings(n.base_settings, n).includes('tags');
// Another window can still take back what it did a moment ago, which only it knows how to.
const free = ({ id, at }) => mine.has(id) || Date.now() - at > 60_000;

async function send(all) {
  for (;;) {
    const busy = (await getDirtyNotes()).some(relabelled);
    const [next] = waiting();
    if (busy || !next || !(all || free(next)) || accountChanged()) return;
    let answer = null;
    try {
      answer = await Api.labelMoved(next.body);
    } catch (e) {
      // (Kept while the server can't be reached or stumbles. One from before Dec 2026 doesn't know the request.)
      if (!refusedNote(e) || e.status === 500) return;
    }
    if (mine.has(next.id)) mine.set(next.id, answer?.undo);
    keep(waiting().filter(({ id }) => id !== next.id));
    serverTold();
  }
}
// Windows take turns.
const inTurn = (all) => (globalThis.navigator?.locks ? navigator.locks.request('label-moves', { ifAvailable: true }, (lock) => lock && send(all)) : send(all));

let running = Promise.resolve();
/** Sends what waits, once the notes are synced. all: also what another window did a moment ago. */
export const sendMoves = (all) => (running = running.then(() => inTurn(all)).catch(() => {}));
