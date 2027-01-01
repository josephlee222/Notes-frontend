// The files of a module as the code editor shows them: what each screen does, the shared functions, files of one's own, and those that the maker writes.
import { textFiles } from '../model/generate.js';
import { codeOf } from '../model/logic.js';
import { PLACES } from '../model/catalogue.js';
import { RESERVED, renameFile, setFile } from '../model/project.js';
import { t } from '../../../kit/texts.js';
import { doesImport, renameImports } from './imports.js';

const written = new WeakMap(); // project -> the files that are made of it
const madeFiles = (project) => written.get(project) || written.set(project, textFiles(project)).get(project);

/** Whether the maker writes this file itself. name: as in view.logic, 'main', 'shared' or 'week.js'. */
export const isMade = (project, name) => name.includes('.') && !Object.hasOwn(project.files, name);
/** The text of a file. */
export const codeIn = (project, name) => (!name.includes('.') ? codeOf(project, name).code : isMade(project, name) ? (madeFiles(project).get(name) ?? '') : project.files[name]);
export const fileOf = (name) => (name.includes('.') ? name : `${name}.js`);

let lastMade = { of: '', names: [] };
/** The names of the files that are made: writing them all out on every letter is too much, and they only change with these. */
function madeNames(project) {
  const of = JSON.stringify([Object.keys(project.places).filter((id) => project.places[id]), Object.keys(project.screens), Object.keys(project.files), !!project.languages.length]);
  if (lastMade.of !== of) lastMade = { of, names: [...madeFiles(project).keys()] };
  return lastMade.names;
}

/** { screens, own, made }: the files by what they are, each { name, file }. */
export function filesOf(project) {
  const entry = (name) => ({ name, file: fileOf(name) });
  const screens = PLACES.flatMap(({ id }) => project.places[id]?.screens || []).map(entry);
  const mine = new Set([...screens.map(({ file }) => file), 'shared.js', ...Object.keys(project.files)]);
  return {
    screens,
    own: Object.keys(project.files).sort().map(entry),
    // (kit.js isn't a text that one reads: the guide is about it.)
    made: madeNames(project).filter((file) => !mine.has(file) && !project.screens[file.replace(/\.js$/, '')] && !file.endsWith('.svg')).map(entry),
  };
}

/** A name for a file, as it was written: 'Week list' -> 'week-list.js'. */
export const cleanName = (text) => {
  const name = text.trim().replace(/^\.?\/+/, '').replace(/\s+/g, '-');
  return !name || /\.[^.]*$/.test(name) ? name : `${name}.js`;
};
/** What is wrong with a name for a file, or ''. */
export function wrongName(project, name, now = '') {
  if (name === now) return '';
  if (!/\.(?:js|css)$/.test(name)) return t('A file ends in .js or .css');
  if (!/^[\p{L}\p{N}][\p{L}\p{N}_-]*\.\w+$/u.test(name)) return t('Use letters, numbers, - and _');
  const base = name.replace(/\.\w+$/, '').toLowerCase();
  const taken = name.endsWith('.css') ? ['kit'] : [...RESERVED, ...Object.keys(project.screens).map((s) => s.toLowerCase())];
  if (taken.includes(base)) return t('The module has a file with this name already');
  return Object.keys(project.files).some((one) => one !== now && one.toLowerCase() === name.toLowerCase()) ? t('There is one with this name already') : '';
}

/** A file gets another name, and those that import it follow. */
export function renameOwnFile(project, from, to) {
  if (from === to || !Object.hasOwn(project.files, from)) return project;
  const next = renameFile(project, from, to);
  const fix = (code) => (from.endsWith('.js') ? renameImports(code, from, to) : code);
  return {
    ...next,
    files: Object.fromEntries(Object.entries(next.files).map(([name, code]) => [name, name.endsWith('.js') ? fix(code) : code])),
    logic: Object.fromEntries(Object.entries(next.logic).map(([name, logic]) => [name, logic.use === 'code' ? { ...logic, text: fix(logic.text) } : logic])),
  };
}
/** The files that import this one: ['main.js']. */
export const usersOf = (project, file) => [...Object.keys(project.logic), ...Object.keys(project.files)].filter((name) => name !== file && !name.endsWith('.css') && doesImport(codeIn(project, name), file)).map(fileOf);
export const addFile = (project, name) => setFile(project, name, '');
