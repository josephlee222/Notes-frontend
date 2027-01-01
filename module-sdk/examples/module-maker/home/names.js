// What a module is called, and its id: that of a new one, of a copy, and of one that gets another name.
import { manifestProblems } from '../../../rules.mjs';
import { idFrom, keepWords } from '../model/project.js';
import { textsOf } from '../model/words.js';

const LONGEST = 60; // letters in a name, as in module.json
const LONGEST_ID = 32;

/** The same name, or with the first number behind it that is free: 'Counter', 'Counter 2'. */
export function freeTitle(name, taken) {
  const has = new Set(taken.map((n) => n.toLowerCase()));
  if (!has.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) if (!has.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`;
}

const few = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');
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

/** A project once more, as another module. copied: its new name. */
export function copyOf(project, copied) {
  const base = `${project.id.slice(0, LONGEST_ID - 5).replace(/-+$/, '')}-${few()}`;
  return { ...rename(project, copied), id: idFrom(copied) === project.id || !/[a-z]/i.test(copied) ? base : idFor(copied), version: '1.0.0' };
}

const rename = (project, name) => {
  const now = { ...project, name: [...name].slice(0, LONGEST).join('') };
  return keepWords(now, project.name, now.name, new Set(textsOf(now).map((text) => text.text)));
};
/** Another name for it. Its id goes along as long as nobody can have it (packed: it was packed before): an id of one's own stays. */
export function renameProject(project, name, { packed = false } = {}) {
  if (!name || name === project.name) return project;
  const now = rename(project, name);
  return !packed && project.id === idFrom(project.name) ? { ...now, id: idFor(name) } : now;
}
