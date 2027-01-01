// Another name for a module that is there, and a copy of one. Its translations go along, for which all of its words have to be known: so this isn't a part of the first page.
import { idFrom, keepWords } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { few, idFor } from './names.js';

const LONGEST = 60; // letters in a name, as in module.json
const LONGEST_ID = 32;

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
