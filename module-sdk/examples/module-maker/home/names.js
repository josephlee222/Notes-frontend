// What a new module is called, and its id. (Giving another name to one that is there is in rename.js: that has to know all of its words.)
import { manifestProblems } from '../../../rules.mjs';
import { idFrom } from '../model/project.js';

/** The same name, or with the first number behind it that is free: 'Counter', 'Counter 2'. */
export function freeTitle(name, taken) {
  const has = new Set(taken.map((n) => n.toLowerCase()));
  if (!has.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) if (!has.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`;
}

/** The translations of a project's name, for the same name with a number behind it: 'Counter 2' is 'カウンター 2'. Another name has none. */
export function numberedWords({ name, words }, called) {
  const number = called.startsWith(`${name} `) ? /^ \d+$/.exec(called.slice(name.length))?.[0] : undefined;
  if (!number) return words;
  return Object.fromEntries(Object.entries(words).map(([l, all]) => [l, all[name] ? { ...all, [called]: all[name] + number } : all]));
}

export const few = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');
const LONGEST_ID = 32;
/** An id with something of its own behind it, for a copy: it isn't to take the place of what it was copied from where that is installed. */
export const ownId = (id) => `${id.slice(0, LONGEST_ID - 5).replace(/-+$/, '')}-${few()}`;
/** Some are the app's own: a module can't be 'calendar'. */
const isTaken = (id) => manifestProblems({ id }, []).some((problem) => problem.includes('is taken'));
/**
 * The id for a name. One without letters for it ('水分') has to have something of its own behind it: two modules with the same id would take each other's place where
 * they are installed.
 */
export function idFor(name, more = few) {
  const id = idFrom(name);
  const own = String(name).normalize('NFKD').toLowerCase().match(/[a-z]/g)?.length > 1;
  if (!own) return `my-module-${more()}`;
  return isTaken(id) ? `my-${id}` : id;
}
