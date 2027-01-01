// A project as the files of an installable module: what is written here is meant to be read, and to be worked on by hand by whoever wants to go on that way.
import { t } from '../../../kit/texts.js';
import { writeBlock } from '../made/blockText.js';
import { codeOf } from './logic.js';
import { placeOf, PLACES } from './catalogue.js';
import { freeName, lower, RESERVED } from './names.js';
import { print, quote } from './print.js';
import { permissionsOf } from './uses.js';
import { ownWord, packedWords } from './words.js';

/** The files of a place: its page and the script that starts it. */
export const PAGE_FILES = { page: 'page', block: 'block', panel: 'panel', action: 'action' };

const asIs = (text) => String(text || '').trim();
const short = (text) => [...asIs(text)].slice(0, 40).join('').trim();
/** A text and its translations as module.json has them: { title, title_localized }. (Too long a one is for the person to put right: problems/rules.js says so.) */
function localized(project, key, text, as = asIs) {
  if (!as(text)) return {};
  const all = Object.fromEntries(project.languages.map((l) => [l, as(ownWord(project, l, text))]).filter(([, word]) => word));
  return { [key]: as(text), ...(Object.keys(all).length && { [`${key}_localized`]: all }) };
}

/** The text that a new block starts with: what the module keeps in it, as it is at first. Without any it is the module's name: the app doesn't start a block that has no text. */
export function startOfBlock(project) {
  const own = project.places.block?.template;
  if (own?.trim()) return own;
  const kept = Object.fromEntries(Object.entries(project.data).filter(([, f]) => f.keep === 'block').map(([name, f]) => [name, f.start]));
  return writeBlock('', kept, project.data) || asIs(project.name) || project.id;
}

/** What its blocks are called in a note: the id, unless it says something else. (That may be longer than such a name.) */
export const languageOf = (project) => project.places.block?.language || project.id.slice(0, 30).replace(/-+$/, '');

/** Without the halves that are left of an emoji when a text is cut in the middle of it: the app takes no package with one. */
const whole = (text) => text.replace(/\p{Surrogate}/gu, '');
export function manifestOf(project) {
  const slots = PLACES.filter(({ id }) => project.places[id]).map(({ id, type }) => {
    const place = project.places[id];
    const title = localized(project, 'title', place.title);
    return {
      type,
      ...(id === 'block' && { language: languageOf(project) }),
      // (The name may have more letters than a title.)
      ...(id === 'page' || title.title ? title : localized(project, 'title', project.name, short)),
      ...(id === 'block' && { template: startOfBlock(project) }),
      entry: `${PAGE_FILES[id]}.html`,
    };
  });
  const clean = (object) => JSON.parse(JSON.stringify(object), (_, v) => (typeof v === 'string' ? whole(v) : v));
  return clean({
    id: project.id,
    ...localized(project, 'name', project.name),
    version: project.version,
    hostApi: 2,
    ...localized(project, 'summary', project.summary),
    author: project.author || undefined,
    icon: project.icon ? 'icon.svg' : undefined,
    entry: slots[0].entry,
    permissions: permissionsOf(project),
    slots,
    network: project.network.length ? project.network : undefined,
  });
}

const html = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const page = (project, id) => `<!doctype html>
<html lang="${project.language}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${html(project.places[id].title || project.name)}</title>
    <link rel="stylesheet" href="./kit.css" />${Object.keys(project.files).filter((name) => name.endsWith('.css')).map((name) => `\n    <link rel="stylesheet" href="./${name}" />`).join('')}
    <script type="module" src="./${PAGE_FILES[id]}.js"></script>
  </head>
  <body></body>
</html>
`;
/** The script of a place: it brings in what its screens do, and starts. */
function starter(project, id) {
  const has = (name) => codeOf(project, name).code.trim();
  const files = [...(has('shared') ? ['shared'] : []), ...project.places[id].screens.filter(has)];
  return `// ${t('{place}: this file starts it. What the screens do is in the files that it imports.', { place: t(placeOf(id).name) })}
import { start } from './kit.js';
import project from './project.js';
${files.map((name) => `import './${name}.js';\n`).join('')}
start(project, '${id}');
`;
}

/** What the running module needs to know of the project. */
export const packedProject = (project) => ({
  title: project.name,
  language: project.language,
  data: project.data,
  places: Object.fromEntries(Object.entries(project.places).map(([id, { screens }]) => [id, screens])),
  screens: Object.fromEntries(Object.entries(project.screens).map(([name, s]) => [name, { ...s, bar: s.bar.length ? s.bar : undefined }])),
});
function projectFile(project) {
  const { title, language, data, places, screens } = packedProject(project);
  const words = project.languages.length > 0;
  return `// ${t('The screens and the data of {name}. The parts are described in the guide of the module maker.', { name: project.name.replace(/[\r\n\u2028\u2029]+/g, ' ') })}
${words ? "import words from './words.js';\n" : ''}
export default {
  title: ${quote(title)},
  language: ${quote(language)},
  data: ${print(data, '  ')},
  places: ${print(places, '  ')},
  screens: ${print(screens, '  ')},${words ? '\n  words,' : ''}
};
`;
}
const wordsFile = (project) => `// ${t('The words in other languages. The text as it is in the layout and in the code is the key.')}
export default ${print(packedWords(project))};
`;

/** The icon as a file: in one colour, as the app draws the icons of modules in its own. */
export const iconFile = ({ d }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d.replace(/[^\w\s.,+-]/g, '')}"/></svg>\n`;

/** The bytes of a data: address. */
export function bytesOf(url) {
  const [, encoding, body] = /^data:[^,]*?(;base64)?,(.*)$/s.exec(url) || [];
  return encoding ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(body || ''));
}

/** The project itself, to open the zip again in the maker. Its pictures are in the package already. */
export const sourceFile = (project) => JSON.stringify({ ...project, pictures: Object.keys(project.pictures) }, null, 1);

/** The files that are text: Map of path -> text, as they are in the package. What the code editor shows, and what the preview runs. */
export function textFiles(project) {
  const files = new Map([['module.json', `${JSON.stringify(manifestOf(project), null, 2)}\n`]]);
  for (const { id } of PLACES) {
    if (!project.places[id]) continue;
    files.set(`${PAGE_FILES[id]}.html`, page(project, id));
    files.set(`${PAGE_FILES[id]}.js`, starter(project, id));
  }
  files.set('project.js', projectFile(project));
  if (project.languages.length) files.set('words.js', wordsFile(project));
  for (const name of ['shared', ...Object.keys(project.screens)]) {
    const { code } = codeOf(project, name);
    if (code.trim()) files.set(`${name}.js`, code.endsWith('\n') ? code : `${code}\n`);
  }
  for (const [name, body] of Object.entries(project.files)) files.set(name, body);
  if (project.icon) files.set('icon.svg', iconFile(project.icon));
  return files;
}

/** The same files with plain letters in their names, wherever one is named: the app finds no others (設定.js, for a screen called 設定). */
function withPlainNames(files) {
  const names = new Map();
  for (const path of files.keys()) {
    if (/^[\x21-\x7e]+$/.test(path)) continue;
    const [, base, end] = /^(.*?)(\.\w+)$/.exec(path);
    const plain = base.normalize('NFKD').replace(/[^\w$-]/g, '').replace(/^[^a-z]+/i, '') || 'file';
    names.set(path, freeName(plain, [...RESERVED, ...[...files.keys(), ...names.values()].map((one) => one.replace(/\.\w+$/, ''))], lower) + end);
  }
  const inText = (text) => [...names].reduce((all, [from, to]) => all.replaceAll(`./${from}`, `./${to}`), text);
  return names.size ? new Map([...files].map(([path, text]) => [names.get(path) ?? path, inText(text)])) : files;
}

/**
 * The whole package: Map of path -> bytes. kit, styles: the text of what made modules run on (standalone/made.js and .css). source: also put the project in, so that the
 * zip can be opened here again.
 */
export function packageFiles(project, { kit, styles, source = true }) {
  const text = new TextEncoder();
  const files = new Map([...withPlainNames(textFiles(project))].map(([path, body]) => [path, text.encode(body)]));
  files.set('kit.js', text.encode(kit));
  files.set('kit.css', text.encode(styles));
  for (const [name, url] of Object.entries(project.pictures)) files.set(`pictures/${name}`, bytesOf(url));
  if (source) files.set('maker.json', text.encode(sourceFile(project)));
  return files;
}
