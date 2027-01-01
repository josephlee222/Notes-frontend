// What the preview runs: the package of the project as it is now, as texts that are ready for the frame (standalone/runner.js).
import { languageOf, PAGE_FILES, startOfBlock, textFiles } from '../model/generate.js';
import { PLACES } from '../model/catalogue.js';
import { permissionsOf } from '../model/uses.js';
import { LONG } from '../words/languages.js';

/** The languages that it can be seen in: its own, and the one to test with. */
export const languagesOf = (project) => [project.language, ...project.languages, LONG];
/** The language for someone whose app speaks this one: that, when the module has it. */
export const languageFor = (project, wanted) => (languagesOf(project).includes(wanted) ? wanted : project.language);

/** What the app calls a place of it, in this language. */
export function labelOf(project, place, language, words = project.words[language]) {
  const word = (text) => (text && (words?.[text] || text)) || '';
  return word(project.places[place]?.title) || word(project.name);
}

/** (Longer words take the place of those that it is written in, so that everything else stays as it is.) */
const spoken = (project, long) => (long ? { ...project, languages: [project.language], words: { [project.language]: long } } : project);

/** The same with the address of each picture in it. */
const withPictures = (css, pictures) => css.replace(/url\(\s*(['"]?)(?:\.\/)?([^'"()\s]+)\1\s*\)/g, (all, _, path) => (pictures[path] ? `url("${pictures[path]}")` : all));

/** The scripts that this one needs, and itself, in their order. */
function reached(order, entry) {
  const parts = new Map(order.map((one) => [one.path, one.parts]));
  const wanted = new Set();
  (function add(path) {
    if (wanted.has(path)) return;
    wanted.add(path);
    for (const part of parts.get(path) || []) if (part.importOf) add(part.importOf);
  })(entry);
  return order.filter(({ path }) => wanted.has(path));
}

/**
 * { key, scripts, styles, pictures, entry, lang, title, module, slot, granted, open } of a place, or { error: { path, line, column, text } } while its code can't run.
 *   key      changes when anything of it does
 *   slot     as module.json has it; module: { id, name, version }, the name in this language
 *   open     names of the data that is only there while it is open
 *   project  what it was made of
 *   count, sites   how many marks are in the scripts, and what they stand for; null without `marks`
 * tools: { kit, styles } of pack/kitFiles.js, prepare of code/transform.js, and long: stretchWords() for the test language, when it is that. marks: that of code/marks.js, when
 * one wants to see it run.
 */
export function makeRun(given, { place, language, kit, styles, prepare, long = null, marks = null }) {
  const project = spoken(given, long);
  const files = textFiles(project);
  // (The package has its pictures as files. Here the screens ask for their addresses: world.file in made/app.js.)
  files.set('project.js', files.get('project.js').replace('export default {', 'export default { files: globalThis.__files,'));
  if (long) files.set('words.js', `export default ${JSON.stringify(project.words)};`);
  files.set('kit.js', kit);
  const entry = `${PAGE_FILES[place]}.js`;
  const written = new Set(['shared.js', ...Object.keys(project.screens).map((name) => `${name}.js`), ...Object.keys(project.files)]); // (nobody wants to see ours run)
  const { order, errors, sites } = prepare(files, { guard: true, marks: marks && { add: marks, of: (path) => written.has(path) } });
  if (!order.some((one) => one.path === entry)) {
    const mine = new Set([`${PAGE_FILES[place]}.js`, 'shared.js', ...project.places[place].screens.map((name) => `${name}.js`), ...Object.keys(project.files)]);
    return { error: errors.find((e) => mine.has(e.path)) || errors[0] || { path: entry, line: 1, text: '' } };
  }
  const pictures = Object.fromEntries(Object.entries(project.pictures).map(([name, url]) => [`pictures/${name}`, url]));
  const scripts = reached(order, entry);
  const own = [...files].filter(([path]) => path.endsWith('.css')).map(([, css]) => withPictures(css, pictures));
  const words = project.words[long ? project.language : language];
  const at = project.places[place];
  const name = words?.[project.name] || project.name;
  const slot = { type: PLACES.find((p) => p.id === place).type, title: at.title || project.name, ...(place === 'block' && { language: languageOf(project) }) };
  const granted = permissionsOf(project);
  const run = {
    place,
    scripts,
    styles: [styles, ...own],
    pictures,
    entry,
    lang: long ? project.language : language,
    title: name,
    module: { id: project.id, name, version: project.version },
    slot,
    label: labelOf(project, place, language, words),
    granted,
    open: Object.keys(project.data).filter((n) => project.data[n].keep === 'open'),
    template: place === 'block' ? startOfBlock(project) : '',
    count: sites ? sites.length : null,
    sites: sites || null,
    project: given,
    empty: !project.screens[at.screens[0]].parts.length && !files.has(`${at.screens[0]}.js`),
  };
  run.key = [language, !!marks, JSON.stringify([slot, granted, run.module, run.label]), ...scripts.filter((s) => s.path !== 'kit.js').map((s) => s.path + JSON.stringify(s.parts)), ...own, ...Object.entries(pictures).flat()].join('\n');
  return run;
}
