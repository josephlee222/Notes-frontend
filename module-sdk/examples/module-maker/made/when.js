// What the module does, and when: when.pressed('add', () => { data.glasses += 1; }). The functions may be async. One that fails says so at the bottom of
// the screen and in the console, and the others go on.
import { ui } from 'notes-sdk';
import { snack, t as own, trouble } from 'notes-kit';

const all = { pressed: new Map(), edited: new Map(), done: new Map(), moved: new Map(), changes: new Map(), opens: new Map(), newDay: [], notesChange: [], noteChange: [], every: [] };
const listeners = new Set(); // told when one was added
const add = (kind, name, fn) => {
  if (typeof fn !== 'function') throw new TypeError(`when.${kind} needs a function`);
  const list = all[kind] instanceof Map ? all[kind].get(name) || all[kind].set(name, []).get(name) : all[kind];
  list.push(fn);
  listeners.forEach((tell) => tell(kind));
  return () => void list.splice(list.indexOf(fn) >>> 0, 1);
};

/** Each of these gives a function that stops it again. */
export const when = {
  /** The module opens: when.opens(fn). Or one of its screens: when.opens('settings', (given) => …), with what go() brought along. */
  opens: (screen, fn) => (typeof screen === 'function' ? add('opens', '', screen) : add('opens', screen, fn)),
  /** A button, a card, a thing in a list, a picture or a button in the app bar was pressed, or Enter in a text field. In a list the function gets the thing and
   *  its place: when.pressed('remove', (item, index) => data.books.splice(index, 1)). */
  pressed: (part, fn) => add('pressed', part, fn),
  /** Something was filled in or switched: when.edited('name', (value, item) => …). It is in the part's data already. */
  edited: (part, fn) => add('edited', part, fn),
  /** The time of a timer is up, also when that was while the module was closed: when.done('rest', () => …). In a list it gets the thing and its place. */
  done: (part, fn) => add('done', part, fn),
  /** A card of a board was moved: when.moved('board', (item, column, before) => …), with the names of the column it is in now and of the one it came from. Those are the
   *  same when only its place in it changed. */
  moved: (part, fn) => add('moved', part, fn),
  /** Data changed, whoever did it, on this device or another: when.changes('glasses', (now, before) => …). */
  changes: (name, fn) => add('changes', name, fn),
  /** A new day began, since the module was last open or while it is: when.newDay((day, before) => …). Once a day for each person. Data that starts afresh each day is
   *  still yesterday's then. */
  newDay: (fn) => add('newDay', '', fn),
  /** Every so many seconds, while the module is open and can be seen: when.every(60, fn). */
  every: (seconds, fn) => add('every', '', Object.assign((...given) => fn(...given), { seconds: Math.max(+seconds || 1, 1) })),
  /** Notes changed anywhere: when.notesChange((changes) => …), each { id, type, updated_at }. */
  notesChange: (fn) => add('notesChange', '', fn),
  /** In a side panel or a note's menu: the note is here, or another one, or it has a newer text: when.noteChange((note) => …). */
  noteChange: (fn) => add('noteChange', '', fn),
};

export const handlers = (kind, name) => (all[kind] instanceof Map ? all[kind].get(name) : all[kind]) || [];
export const names = (kind) => [...all[kind].keys()].filter((name) => all[kind].get(name).length);
export const onWhen = (fn) => listeners.add(fn);

let seen = true;
/** Whether anybody sees this page: not a menu action without anything on its screen. */
export const isSeen = (is) => void (seen = is);
/** A message for a moment, by the app when nobody sees this page. (That one also stays when the page goes, and has no button.) */
export const message = (text, options) => (seen ? snack(text, options) : void ui.toast(text).catch(() => {}));
/** Say that something of the module's went wrong. */
export function fail(error) {
  console.error(error);
  message(trouble(error, error?.code ? undefined : own("Something in this module didn't work.")));
}
/** Run them. Gives a promise while one of them isn't done yet, else nothing. */
export function run(list, ...given) {
  const going = [];
  for (const fn of [...list]) {
    try {
      const done = fn(...given);
      if (done?.then) going.push(done.then(() => {}, fail));
    } catch (error) {
      fail(error);
    }
  }
  return going.length ? Promise.all(going) : undefined;
}
