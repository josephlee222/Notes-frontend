// What the server would say about the package (module-sdk/rules.mjs), in words that fit here, and with the way to where it can be put right.
import { t } from 'notes-kit';
import { check } from '../../../rules.mjs';
import { textFiles } from '../model/generate.js';
import { placeOf } from '../model/catalogue.js';
import { atDetails, atLogic, languageName } from './titles.js';

const TYPES = { page: 'page', codeblock: 'block', panel: 'panel', note_action: 'action' };
// [a pattern for the sentence, (match, project) => { field, text, section? }]. field: what it is about, the same for all of its languages.
const WORDS = [
  [/^module\.json: "id" must/, () => ['id', t('ID: 3–32 lowercase letters, digits or hyphens, starting with a letter')]],
  [/^module\.json: "(.+)" is taken by the app itself/, ([, id]) => ['id', t('ID “{id}” is reserved', { id })]],
  [/^module\.json: "version"/, () => ['version', t('Version must be three numbers, e.g. 1.0.0')]],
  [/^module\.json: "name"/, () => ['name', t('Name must be 1–{n} characters', { n: 60 })]],
  [/^module\.json: "summary"/, () => ['summary', t('Description too long (max {n} characters)', { n: 200 })]],
  [/^module\.json: "([\w-]+)" in "(name|summary)_localized"/, ([, l, key]) => [`${key} ${l}`, t('{language} text too long (max {n} characters)', { language: languageName(l), n: key === 'name' ? 60 : 200 }), 'words']],
  [/^module\.json: "([\w-]+)" in the (\w+) slot's "title_localized"/, ([, l, type]) => [`title ${TYPES[type]} ${l}`, t('{language} title for “{place}” too long (max {n} characters)', { language: languageName(l), place: t(placeOf(TYPES[type]).name), n: 40 }), 'words']],
  [/^module\.json: the (\w+) slot's "title"/, ([, type]) => [`title ${TYPES[type]}`, t('Title for “{place}” must be 1–{n} characters', { place: t(placeOf(TYPES[type]).name), n: 40 }), 'places']],
  [/^module\.json: a codeblock slot needs a "language"/, () => ['language', t('Block name: lowercase letters, digits and hyphens, not reserved'), 'places']],
  [/^module\.json: the codeblock slot's "template"/, () => ['template', t('Default content: max 2,000 characters, no ```'), 'places']],
  [/^module\.json: "network" lists/, () => ['network', t('Maximum {n} websites', { n: 10 }), 'permissions']],
  [/^module\.json: "(.*)" in "network"/, ([, site]) => [`network ${site}`, t('Invalid website “{site}”. Example: https://api.example.com', { site }), 'permissions']],
  [/^(.+): (?:(\.\w+) files|files without an ending) can't be/, ([, file]) => [`file ${file}`, t('Unsupported file: {file}', { file }), 'files']],
  [/^(.+): a package can't hold a file/, ([, file]) => [`file ${file}`, t('Unsupported file: {file}', { file }), 'files']],
  [/^(.+) and (.+) differ only in capitals/, ([, a, b]) => [`file ${a}`, t('{a} and {b} differ only in case', { a, b }), 'files']],
  [/^(\d+) files: a package holds/, () => ['files', t('Too many files (max {n})', { n: 500 }), 'files']],
  [/^([\d.]+ MB) in all/, ([, size]) => ['size', t('Package too large: {size} (max {most} MB)', { size, most: 25 }), 'files']],
];

/** One of the sentences as a problem. */
function fromRule(project, sentence, level) {
  for (const [pattern, words] of WORDS) {
    const m = pattern.exec(sentence);
    if (!m) continue;
    const [field, text, section = 'about'] = words(m, project);
    return { id: `rule ${field}`, field, level, text, where: section === 'words' ? t('Translations') : t('Details'), icon: section, at: section === 'words' ? { tab: 'words' } : atDetails(section, field) };
  }
  // (Something that nobody thought of: as the rules say it. In a page of its own making it can only come from a file of the person's.)
  const [, file] = /^([\w./-]+\.\w+), line/.exec(sentence) || [];
  return { id: `rule ${sentence}`, level, text: sentence, where: t('Details'), icon: 'about', at: file && project.files[file] != null ? atLogic(project, file) : atDetails('about') };
}

const bytes = (text) => new TextEncoder().encode(text);
const ONE = new Uint8Array(1);
/** All that the rules say about the package that this would make. (What is missing in some language is counted elsewhere.) */
export function ruleProblems(project) {
  const files = new Map([...textFiles(project)].map(([path, text]) => [path, bytes(text)]));
  files.set('kit.js', ONE);
  files.set('kit.css', ONE);
  // (Only how large they are counts.)
  for (const [name, url] of Object.entries(project.pictures)) files.set(`pictures/${name}`, { length: Math.round((url.length * 3) / 4) });
  const { errors, warnings } = check(files);
  const all = [...errors.map((e) => fromRule(project, e, 'error')), ...warnings.map((w) => fromRule(project, w, 'warning'))];
  return all.filter((p, i) => all.findIndex((q) => q.id === p.id) === i);
}
